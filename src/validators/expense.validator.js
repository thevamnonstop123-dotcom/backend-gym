'use strict';

const { markSafeApplicationError } = require('../utils/safe-error-log');

const EXPENSE_FIELDS = new Set(['categoryId', 'expenseDate', 'amount', 'description']);
const LIST_QUERY_FIELDS = new Set(['search', 'categoryId', 'from', 'to', 'page', 'limit']);
const REPORT_QUERY_FIELDS = new Set(['month']);
const DESCRIPTION_MAX_LENGTH = 255;

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = 'VALIDATION_ERROR';
  return markSafeApplicationError(error);
}

function parsePositiveInteger(value, fieldName, maximum = Number.MAX_SAFE_INTEGER) {
  const text = typeof value === 'number' ? String(value) : value;
  if (typeof text !== 'string' || !/^[1-9]\d*$/.test(text)) {
    throw new RangeError(`${fieldName} must be a positive integer.`);
  }
  const number = Number(text);
  if (!Number.isSafeInteger(number) || number > maximum) {
    throw new RangeError(`${fieldName} is outside the supported range.`);
  }
  return number;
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

// EXP-01: the amount must be greater than zero. It is returned as a string with
// exactly two decimals so DECIMAL(12,2) never goes through floating point.
function validateAmount(value) {
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new TypeError('Amount is required.');
  }
  const number = Number(value);
  if (typeof value === 'string' && value.trim() === '') {
    throw new TypeError('Amount is required.');
  }
  if (!Number.isFinite(number)) {
    throw new TypeError('Amount must be a number.');
  }
  if (number <= 0) {
    throw new RangeError('Amount must be greater than 0.');
  }
  const text = typeof value === 'number' ? String(value) : value.trim();
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) {
    throw new RangeError('Amount must have at most 10 digits and 2 decimal places.');
  }
  return number.toFixed(2);
}

function validateDescription(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Description is required.');
  }
  const description = value.trim();
  if (description.length === 0) {
    throw new RangeError('Description must not be empty.');
  }
  if (Array.from(description).length > DESCRIPTION_MAX_LENGTH) {
    throw new RangeError(`Description must not exceed ${DESCRIPTION_MAX_LENGTH} characters.`);
  }
  return description;
}

function validateExpenseBody(req, _res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    next(validationError('Request body must be an object.'));
    return;
  }
  if (Object.keys(body).some((field) => !EXPENSE_FIELDS.has(field))) {
    next(validationError('Request body contains unsupported fields.'));
    return;
  }

  try {
    if (typeof body.categoryId !== 'number') {
      throw new TypeError('Category is required.');
    }
    req.validated = {
      ...(req.validated || {}),
      body: {
        categoryId: parsePositiveInteger(body.categoryId, 'Category'),
        expenseDate: validateDate(body.expenseDate, 'Expense date'),
        amount: validateAmount(body.amount),
        description: validateDescription(body.description)
      }
    };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateExpenseId(req, _res, next) {
  try {
    req.validated = {
      ...(req.validated || {}),
      params: { expenseId: parsePositiveInteger(req.params?.expenseId, 'Expense ID') }
    };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateListExpenses(req, _res, next) {
  const query = req.query || {};
  if (Object.keys(query).some((field) => !LIST_QUERY_FIELDS.has(field))) {
    next(validationError('Query contains unsupported fields.'));
    return;
  }

  try {
    let search = null;
    if (query.search !== undefined) {
      if (typeof query.search !== 'string') {
        throw new TypeError('Search must be a string.');
      }
      search = query.search.trim();
      if (Array.from(search).length > 100) {
        throw new RangeError('Search must not exceed 100 characters.');
      }
      search = search || null;
    }

    const categoryId = query.categoryId === undefined || query.categoryId === ''
      ? null
      : parsePositiveInteger(query.categoryId, 'Category');
    const from = query.from === undefined || query.from === '' ? null : validateDate(query.from, 'From date');
    const to = query.to === undefined || query.to === '' ? null : validateDate(query.to, 'To date');
    if (from && to && to < from) {
      throw new RangeError('To date must be on or after the from date.');
    }

    const page = query.page === undefined ? 1 : parsePositiveInteger(query.page, 'Page');
    const limit = query.limit === undefined ? 10 : parsePositiveInteger(query.limit, 'Limit', 100);
    if (!Number.isSafeInteger((page - 1) * limit)) {
      throw new RangeError('Page and limit produce an unsafe offset.');
    }

    req.validated = { query: { search, categoryId, from, to, page, limit } };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateReportQuery(req, _res, next) {
  const query = req.query || {};
  if (Object.keys(query).some((field) => !REPORT_QUERY_FIELDS.has(field))) {
    next(validationError('Query contains unsupported fields.'));
    return;
  }

  try {
    let month = query.month;
    if (month === undefined || month === '') {
      month = new Date().toISOString().slice(0, 7);
    }
    if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw new RangeError('Month must use YYYY-MM format.');
    }
    req.validated = { query: { month } };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

module.exports = {
  validateExpenseBody,
  validateExpenseId,
  validateListExpenses,
  validateReportQuery
};