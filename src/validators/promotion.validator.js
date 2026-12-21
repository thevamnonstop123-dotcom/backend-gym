"use strict";
const {
  validationError,
  objectBody,
  rejectUnsupportedFields,
  text,
  decimal,
  boolean,
  bigintId,
  listQuery,
  runValidation,
  status,
} = require("./plan.validation");
const BENEFIT_TYPES = new Set([
  "discount_percent",
  "discount_amount",
  "bonus_days",
]);
const CREATE = new Set([
  "code",
  "title",
  "planBenefits",
  "benefitType",
  "discountPercent",
  "discountAmount",
  "bonusDays",
  "startDate",
  "endDate",
  "maxUses",
]);
const UPDATE = new Set([...CREATE, "status"]);
function date(value, name) {
  const parsed =
    typeof value === "string" ? new Date(`${value}T00:00:00.000Z`) : null;
  if (value === null) return null;
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(parsed?.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  )
    throw new RangeError(`${name} must use YYYY-MM-DD.`);
  return value;
}
function integer(value, name, { required = false } = {}) {
  if (value === undefined && !required) return undefined;
  if (!Number.isSafeInteger(value) || value < 1)
    throw new RangeError(`${name} must be a positive whole number.`);
  return value;
}
function normalize(body, create) {
  objectBody(body);
  rejectUnsupportedFields(body, create ? CREATE : UPDATE);
  if (!create && Object.keys(body).length === 0)
    throw new RangeError(
      "Request body must contain at least one supported field.",
    );
  const out = {};
  if (create || Object.hasOwn(body, "code"))
    out.code = text(body.code, "Code", 50, { required: true }).toUpperCase();
  if (create || Object.hasOwn(body, "title"))
    out.title = text(body.title, "Title", 120, { required: true });
  if (Object.hasOwn(body, "planBenefits")) {
    if (body.planBenefits !== null && !Array.isArray(body.planBenefits))
      throw new TypeError("Plan benefits must be an array or null.");
    out.planBenefits = body.planBenefits;
  }
  const type =
    create || Object.hasOwn(body, "benefitType") ? body.benefitType : undefined;
  if (type !== undefined) {
    if (!BENEFIT_TYPES.has(type))
      throw new RangeError("Benefit type is not supported.");
    out.benefitType = type;
  }
  for (const [field, name] of [
    ["discountPercent", "Discount percent"],
    ["discountAmount", "Discount amount"],
  ])
    if (Object.hasOwn(body, field)) out[field] = decimal(body[field], name);
  if (Object.hasOwn(body, "bonusDays"))
    out.bonusDays = integer(body.bonusDays, "Bonus days", { required: true });
  const actualType = out.benefitType;
  if (create && !actualType) throw new TypeError("Benefit type is required.");
  if (
    !actualType &&
    ["discountPercent", "discountAmount", "bonusDays"].some((field) =>
      Object.hasOwn(out, field),
    )
  )
    throw new TypeError("Benefit type is required when changing a benefit.");
  if (actualType) {
    const wanted =
      actualType === "discount_percent"
        ? "discountPercent"
        : actualType === "discount_amount"
          ? "discountAmount"
          : "bonusDays";
    if (!Object.hasOwn(out, wanted))
      throw new TypeError(`${wanted} is required for ${actualType}.`);
    if (
      (wanted === "discountPercent" &&
        (out[wanted] === "0.00" || Number(out[wanted]) > 100)) ||
      (wanted === "discountAmount" && out[wanted] === "0.00")
    )
      throw new RangeError(`${wanted} is outside the permitted range.`);
    for (const field of ["discountPercent", "discountAmount", "bonusDays"])
      if (field !== wanted && Object.hasOwn(out, field))
        throw new RangeError(
          `Only ${wanted} may be supplied for ${actualType}.`,
        );
  }
  if (Object.hasOwn(body, "startDate"))
    out.startDate = date(body.startDate, "Start date");
  if (Object.hasOwn(body, "endDate"))
    out.endDate = date(body.endDate, "End date");
  if (out.startDate && out.endDate && out.endDate < out.startDate)
    throw new RangeError("End date must not precede start date.");
  if (Object.hasOwn(body, "maxUses"))
    out.maxUses = integer(body.maxUses, "Maximum uses", { required: true });
  if (Object.hasOwn(body, "status")) out.status = status(body.status);
  return out;
}
function make(kind, create) {
  return (req, _res, next) =>
    runValidation(req, next, () => {
      req.validated = {
        ...(req.validated || {}),
        body: normalize(req.body, create),
      };
    });
}
const validatePromotionId = (req, _res, next) =>
  runValidation(req, next, () => {
    req.validated = {
      ...(req.validated || {}),
      params: {
        promotionId: bigintId(req.params?.promotionId, "Promotion ID"),
      },
    };
  });
const validateListPromotions = (req, _res, next) =>
  runValidation(req, next, () => {
    req.validated = {
      ...(req.validated || {}),
      query: listQuery(req.query || {}, {}),
    };
  });
const validatePromotionAnnouncement = (req, _res, next) =>
  runValidation(req, next, () => {
    const body = req.body === undefined ? {} : req.body;
    objectBody(body);
    rejectUnsupportedFields(body, new Set(["announced"]));
    const announced = Object.hasOwn(body, "announced")
      ? boolean(body.announced, "Announced")
      : true;
    if (!announced) throw new RangeError("Announcement can only be enabled.");
    req.validated = { ...(req.validated || {}), body: { announced } };
  });
module.exports = {
  validateCreatePromotion: make("create", true),
  validateUpdatePromotion: make("update", false),
  validatePromotionId,
  validateListPromotions,
  validatePromotionAnnouncement,
};
