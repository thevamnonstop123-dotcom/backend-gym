"use strict";

const {
  bigintId,
  boolean,
  decimal,
  facilities,
  listQuery,
  objectBody,
  rejectUnsupportedFields,
  runValidation,
  status,
  text,
} = require("./plan.validation");

const TIERS = new Set(["express", "standard", "premium"]);
const CREATE_FIELDS = new Set(["tier", "name", "price", "currency", "facilities", "status", "announced"]);
const UPDATE_FIELDS = new Set(["tier", "name", "price", "currency", "facilities", "status", "announced"]);

function normalize(body, { create = false } = {}) {
  objectBody(body);
  rejectUnsupportedFields(body, create ? CREATE_FIELDS : UPDATE_FIELDS);
  if (!create && Object.keys(body).length === 0)
    throw new RangeError(
      "Request body must contain at least one supported field.",
    );
  const result = {};
  if (create || Object.hasOwn(body, "tier") || Object.hasOwn(body, "name")) {
    if (Object.hasOwn(body, "tier") && Object.hasOwn(body, "name"))
      throw new RangeError("Provide either tier or name, not both.");
    const rawTier = Object.hasOwn(body, "tier") ? body.tier : body.name;
    const tier = text(rawTier, "Tier", 50, { required: true }).toLowerCase();
    if (!TIERS.has(tier))
      throw new RangeError("Tier must be express, standard, or premium.");
    result.tier = tier;
  }
  if (create || Object.hasOwn(body, "price"))
    result.price = decimal(body.price, "Price");
  if (Object.hasOwn(body, "currency")) {
    result.currency = text(body.currency, "Currency", 10, { required: true }).toUpperCase();
    if (result.currency !== "MMK") throw new RangeError("New transactions must use MMK.");
  }
  if (Object.hasOwn(body, "facilities"))
    result.facilities = facilities(body.facilities);
  if (Object.hasOwn(body, "status")) result.status = status(body.status);
  if (Object.hasOwn(body, "announced")) result.announced = boolean(body.announced, "Announced");
  return result;
}

function validateCreateDailyPass(req, _res, next) {
  runValidation(req, next, () => {
    req.validated = {
      ...(req.validated || {}),
      body: normalize(req.body, { create: true }),
    };
  });
}
function validateUpdateDailyPass(req, _res, next) {
  runValidation(req, next, () => {
    req.validated = { ...(req.validated || {}), body: normalize(req.body) };
  });
}
function validateDailyPassId(req, _res, next) {
  runValidation(req, next, () => {
    req.validated = {
      ...(req.validated || {}),
      params: {
        dailyPassId: bigintId(req.params?.dailyPassId, "Daily pass ID"),
      },
    };
  });
}
function validateListDailyPasses(req, _res, next) {
  runValidation(req, next, () => {
    req.validated = {
      ...(req.validated || {}),
      query: listQuery(req.query || {}, { tiers: TIERS }),
    };
  });
}
function validateDailyPassStatus(req, _res, next) {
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
function validateDailyPassAnnouncement(req, _res, next) {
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
  validateCreateDailyPass,
  validateUpdateDailyPass,
  validateDailyPassId,
  validateListDailyPasses,
  validateDailyPassStatus,
  validateDailyPassAnnouncement,
};
