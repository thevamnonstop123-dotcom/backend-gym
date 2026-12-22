"use strict";

const { markSafeApplicationError } = require("../utils/safe-error-log");

const MAX_BIGINT_UNSIGNED = "18446744073709551615";

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = "VALIDATION_ERROR";
  return markSafeApplicationError(error);
}

function objectBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new TypeError("Request body must be an object.");
  }
  return body;
}

function rejectUnsupportedFields(body, fields) {
  if (Object.keys(body).some((field) => !fields.has(field))) {
    throw new RangeError("Request body contains unsupported fields.");
  }
}

function text(
  value,
  fieldName,
  maximumLength,
  { required = false, nullable = false } = {},
) {
  if (value === undefined) {
    if (required) throw new TypeError(`${fieldName} is required.`);
    return undefined;
  }
  if (value === null && nullable) return null;
  if (typeof value !== "string")
    throw new TypeError(`${fieldName} must be a string.`);
  const normalized = value.trim();
  if (!normalized) throw new RangeError(`${fieldName} must not be empty.`);
  if (Array.from(normalized).length > maximumLength)
    throw new RangeError(
      `${fieldName} must not exceed ${maximumLength} characters.`,
    );
  return normalized;
}

function decimal(value, fieldName, { allowNumber = false } = {}) {
  const normalized =
    allowNumber && typeof value === "number" && Number.isFinite(value)
      ? String(value)
      : value;
  if (typeof normalized !== "string" || !/^\d{1,10}(?:\.\d{1,2})?$/.test(normalized)) {
    throw new RangeError(
      `${fieldName} must be a non-negative decimal amount with up to 10 integer digits and 2 decimal places.`,
    );
  }
  const [integer, fraction = ""] = normalized.split(".");
  return `${integer}.${fraction.padEnd(2, "0")}`;
}

function facilities(value) {
  if (value === null) return null;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new TypeError("Facilities must be an array of strings or null.");
  }
  return value.map((item) => {
    const normalized = item.trim();
    if (!normalized)
      throw new RangeError("Each facility must not be empty.");
    return normalized;
  });
}

function durationMonths(value) {
  if (!Number.isSafeInteger(value) || value < 1 || value > 1200) {
    throw new RangeError(
      "Duration months must be a whole number from 1 to 1200.",
    );
  }
  return value;
}

function boolean(value, fieldName) {
  if (typeof value !== "boolean")
    throw new TypeError(`${fieldName} must be a boolean.`);
  return value;
}

function status(value) {
  if (value !== "active" && value !== "inactive")
    throw new RangeError("Status must be active or inactive.");
  return value;
}

function bigintId(value, fieldName) {
  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value) ||
    value.length > 20 ||
    (value.length === 20 && value > MAX_BIGINT_UNSIGNED)
  ) {
    throw new RangeError(`${fieldName} must be an unsigned BIGINT identifier.`);
  }
  return value;
}

function positiveInteger(value, fieldName, maximum = Number.MAX_SAFE_INTEGER) {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value))
    throw new RangeError(`${fieldName} must be a positive integer.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > maximum)
    throw new RangeError(`${fieldName} is outside the supported range.`);
  return parsed;
}

function listQuery(query, { tiers }) {
  const allowed = new Set([
    "search",
    "tier",
    "status",
    "announced",
    "page",
    "limit",
  ]);
  if (Object.keys(query).some((field) => !allowed.has(field)))
    throw new RangeError("Query contains unsupported fields.");
  const search =
    query.search === undefined ? null : text(query.search, "Search", 100);
  const tier = query.tier === undefined ? null : text(query.tier, "Tier", 50);
  if (tier !== null && tiers && !tiers.has(tier))
    throw new RangeError("Tier is not supported.");
  const requestedStatus =
    query.status === undefined ? null : status(query.status);
  const announced =
    query.announced === undefined ? null : booleanQuery(query.announced);
  const page =
    query.page === undefined ? 1 : positiveInteger(query.page, "Page");
  const limit =
    query.limit === undefined ? 20 : positiveInteger(query.limit, "Limit", 100);
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset))
    throw new RangeError("Page and limit produce an unsafe offset.");
  return {
    search: search || null,
    tier: tier || null,
    status: requestedStatus,
    announced,
    page,
    limit,
  };
}

function booleanQuery(value) {
  if (value === "true") return true;
  if (value === "false") return false;
  throw new RangeError("Announced must be true or false.");
}

function runValidation(req, next, build) {
  try {
    build();
    next();
  } catch (error) {
    next(
      error.code === "VALIDATION_ERROR"
        ? error
        : validationError(error.message),
    );
  }
}

module.exports = {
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
  validationError,
};
