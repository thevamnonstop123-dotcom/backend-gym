"use strict";

const {
  bigintId,
  boolean,
  decimal,
  durationMonths,
  facilities,
  listQuery,
  objectBody,
  rejectUnsupportedFields,
  runValidation,
  status,
  text,
} = require("./plan.validation");

const CREATE_FIELDS = new Set([
  "name",
  "tier",
  "durationMonths",
  "duration_months",
  "duration",
  "price",
  "currency",
  "registrationFee",
  "facilities",
  "stripePriceId",
  "effectiveFrom",
  "effective_from",
  "effectiveTo",
  "effective_to",
  "status",
]);
const UPDATE_FIELDS = new Set([
  "name",
  "tier",
  "durationMonths",
  "duration_months",
  "duration",
  "price",
  "currency",
  "registrationFee",
  "facilities",
  "stripePriceId",
  "effectiveFrom",
  "effective_from",
  "effectiveTo",
  "effective_to",
  "status",
]);

function strictDate(value, fieldName) {
  if (value === null) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError(`${fieldName} must use YYYY-MM-DD.`);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new RangeError(`${fieldName} must use YYYY-MM-DD.`);
  return value;
}

function aliased(body, names, label) {
  const supplied = names.filter((name) => Object.hasOwn(body, name));
  if (supplied.length > 1) throw new RangeError(`${label} must be supplied using only one alias.`);
  return supplied.length ? body[supplied[0]] : undefined;
}

function normalize(body, { create = false } = {}) {
  objectBody(body);
  rejectUnsupportedFields(body, create ? CREATE_FIELDS : UPDATE_FIELDS);
  if (!create && Object.keys(body).length === 0)
    throw new RangeError(
      "Request body must contain at least one supported field.",
    );
  const result = {};
  if (create || Object.hasOwn(body, "name"))
    result.name = text(body.name, "Name", 100, { required: true });
  if (Object.hasOwn(body, "tier"))
    result.tier = text(body.tier, "Tier", 50, { nullable: true });
  const suppliedDuration = aliased(body, ["durationMonths", "duration_months", "duration"], "Duration months");
  if (create || suppliedDuration !== undefined)
    result.durationMonths = durationMonths(suppliedDuration);
  if (create || Object.hasOwn(body, "price"))
    result.price = decimal(body.price, "Price");
  if (Object.hasOwn(body, "registrationFee"))
    result.registrationFee = decimal(body.registrationFee, "Registration fee");
  if (Object.hasOwn(body, "currency")) {
    result.currency = text(body.currency, "Currency", 10, { required: true }).toUpperCase();
    if (result.currency !== "MMK") throw new RangeError("New transactions must use MMK.");
  }
  if (Object.hasOwn(body, "facilities"))
    result.facilities = facilities(body.facilities);
  if (Object.hasOwn(body, "stripePriceId"))
    result.stripePriceId = text(body.stripePriceId, "Stripe price ID", 100, {
      nullable: true,
    });
  const effectiveFrom = aliased(body, ["effectiveFrom", "effective_from"], "Effective from");
  const effectiveTo = aliased(body, ["effectiveTo", "effective_to"], "Effective to");
  if (effectiveFrom !== undefined) result.effectiveFrom = strictDate(effectiveFrom, "Effective from");
  if (effectiveTo !== undefined) result.effectiveTo = strictDate(effectiveTo, "Effective to");
  if (result.effectiveFrom && result.effectiveTo && result.effectiveTo < result.effectiveFrom) throw new RangeError("Effective end date must not precede effective start date.");
  if (Object.hasOwn(body, "status")) result.status = status(body.status);
  return result;
}

function validateCreateMembershipPlan(req, _res, next) {
  runValidation(req, next, () => {
    req.validated = {
      ...(req.validated || {}),
      body: normalize(req.body, { create: true }),
    };
  });
}
function validateUpdateMembershipPlan(req, _res, next) {
  runValidation(req, next, () => {
    req.validated = { ...(req.validated || {}), body: normalize(req.body) };
  });
}
function validateMembershipPlanId(req, _res, next) {
  runValidation(req, next, () => {
    req.validated = {
      ...(req.validated || {}),
      params: { planId: bigintId(req.params?.planId, "Plan ID") },
    };
  });
}
function validateListMembershipPlans(req, _res, next) {
  runValidation(req, next, () => {
    req.validated = {
      ...(req.validated || {}),
      query: listQuery(req.query || {}, {}),
    };
  });
}
function validateMembershipPlanStatus(req, _res, next) {
  runValidation(req, next, () => {
    objectBody(req.body);
    rejectUnsupportedFields(req.body, new Set(["status"]));
    if (Object.keys(req.body).length !== 1)
      throw new RangeError("Request body must contain only status.");
    req.validated = {
      ...(req.validated || {}),
      body: { status: status(req.body.status) },
    };
  });
}
function validateMembershipPlanAnnouncement(req, _res, next) {
  runValidation(req, next, () => {
    objectBody(req.body);
    rejectUnsupportedFields(req.body, new Set(["announced"]));
    if (Object.keys(req.body).length !== 1)
      throw new RangeError("Request body must contain only announced.");
    req.validated = {
      ...(req.validated || {}),
      body: { announced: boolean(req.body.announced, "Announced") },
    };
  });
}
module.exports = {
  validateCreateMembershipPlan,
  validateUpdateMembershipPlan,
  validateMembershipPlanId,
  validateListMembershipPlans,
  validateMembershipPlanStatus,
  validateMembershipPlanAnnouncement,
};
