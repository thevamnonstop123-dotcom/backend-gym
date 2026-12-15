'use strict';

const { markSafeApplicationError } = require('../utils/safe-error-log');

const PAYMENT_TYPES = Object.freeze(['membership', 'registration', 'daily']);
const PAYMENT_STATUSES = Object.freeze(['pending', 'paid', 'failed', 'refunded']);
const FINANCIAL_QUERY_FIELDS = new Set(['from', 'to']);
const PAYMENT_QUERY_FIELDS = new Set(['from', 'to', 'search', 'method', 'type', 'status', 'page', 'limit']);
const MAX_RANGE_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = 'VALIDATION_ERROR';
  return markSafeApplicationError(error);
}

function validateDate(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError(`${label} must use YYYY-MM-DD format.`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new RangeError(`${label} must be a valid calendar date.`);
  }
  return value;
}

// Without dates, a report covers the current month so far.
function defaultRange(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

function resolveRange(query) {
  const defaults = defaultRange();
  const from = query.from === undefined || query.from === '' ? null : validateDate(query.from, 'From date');
  const to = query.to === undefined || query.to === '' ? null : validateDate(query.to, 'To date');
  // A missing bound falls back to the start of the other bound's month, or to today.
  const range = {
    from: from ?? (to ? `${to.slice(0, 7)}-01` : defaults.from),
    to: to ?? defaults.to
  };
  if (range.to < range.from) {
    throw new RangeError('To date must be on or after the from date.');
  }
  const days = (Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / DAY_MS;
  if (days > MAX_RANGE_DAYS - 1) {
    throw new RangeError(`The date range must not exceed ${MAX_RANGE_DAYS} days.`);
  }
  return range;
}

function parsePositiveInteger(value, fieldName, maximum = Number.MAX_SAFE_INTEGER) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new RangeError(`${fieldName} must be a positive integer.`);
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number > maximum) {
    throw new RangeError(`${fieldName} is outside the supported range.`);
  }
  return number;
}

function optionalText(value, label, maximum) {
  if (value === undefined || value === '') {
    return null;
  }
  if (typeof value !== 'string') {
    throw new TypeError(`${label} must be a string.`);
  }
  const text = value.trim();
  if (Array.from(text).length > maximum) {
    throw new RangeError(`${label} must not exceed ${maximum} characters.`);
  }
  return text || null;
}

function validateFinancialQuery(req, _res, next) {
  const query = req.query || {};
  if (Object.keys(query).some((field) => !FINANCIAL_QUERY_FIELDS.has(field))) {
    next(validationError('Query contains unsupported fields.'));
    return;
  }

  try {
    req.validated = { query: resolveRange(query) };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validatePaymentQuery(req, _res, next) {
  const query = req.query || {};
  if (Object.keys(query).some((field) => !PAYMENT_QUERY_FIELDS.has(field))) {
    next(validationError('Query contains unsupported fields.'));
    return;
  }

  try {
    const range = resolveRange(query);

    let type = null;
    if (query.type !== undefined && query.type !== '') {
      if (!PAYMENT_TYPES.includes(query.type)) {
        throw new RangeError('Type must be membership, registration, or daily.');
      }
      type = query.type;
    }

    // Reports default to settled (paid) payments; 'all' includes every status.
    let status = 'paid';
    if (query.status !== undefined && query.status !== '') {
      if (query.status !== 'all' && !PAYMENT_STATUSES.includes(query.status)) {
        throw new RangeError('Status must be pending, paid, failed, refunded, or all.');
      }
      status = query.status;
    }

    const page = query.page === undefined ? 1 : parsePositiveInteger(query.page, 'Page');
    const limit = query.limit === undefined ? 10 : parsePositiveInteger(query.limit, 'Limit', 100);
    if (!Number.isSafeInteger((page - 1) * limit)) {
      throw new RangeError('Page and limit produce an unsafe offset.');
    }

    req.validated = {
      query: {
        ...range,
        search: optionalText(query.search, 'Search', 100),
        method: optionalText(query.method, 'Method', 40),
        type,
        status,
        page,
        limit
      }
    };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

module.exports = {
  MAX_RANGE_DAYS,
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
  validateFinancialQuery,
  validatePaymentQuery
};