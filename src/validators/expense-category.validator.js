'use strict';

const { markSafeApplicationError } = require('../utils/safe-error-log');

const CATEGORY_STATUSES = Object.freeze(['Active', 'Inactive']);
const CATEGORY_FIELDS = new Set(['name', 'status']);
const LIST_QUERY_FIELDS = new Set(['search', 'status', 'page', 'limit']);
const NAME_MAX_LENGTH = 80;

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = 'VALIDATION_ERROR';
  return markSafeApplicationError(error);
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

function validateStatus(value) {
  if (typeof value !== 'string' || !CATEGORY_STATUSES.includes(value)) {
    throw new RangeError('Status must be Active or Inactive.');
  }
  return value;
}

function validateCategoryBody(req, _res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    next(validationError('Request body must be an object.'));
    return;
  }
  if (Object.keys(body).some((field) => !CATEGORY_FIELDS.has(field))) {
    next(validationError('Request body contains unsupported fields.'));
    return;
  }

  try {
    if (typeof body.name !== 'string') {
      throw new TypeError('Category name is required.');
    }
    const name = body.name.trim();
    if (name.length === 0) {
      throw new RangeError('Category name must not be empty.');
    }
    if (Array.from(name).length > NAME_MAX_LENGTH) {
      throw new RangeError(`Category name must not exceed ${NAME_MAX_LENGTH} characters.`);
    }
    const status = body.status === undefined ? 'Active' : validateStatus(body.status);

    req.validated = { ...(req.validated || {}), body: { name, status } };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateCategoryId(req, _res, next) {
  try {
    req.validated = {
      ...(req.validated || {}),
      params: { categoryId: parsePositiveInteger(req.params?.categoryId, 'Category ID') }
    };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateListCategories(req, _res, next) {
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
      search = query.search.trim().slice(0, 100) || null;
    }
    const status = query.status === undefined || query.status === '' ? null : validateStatus(query.status);
    const page = query.page === undefined ? 1 : parsePositiveInteger(query.page, 'Page');
    const limit = query.limit === undefined ? 10 : parsePositiveInteger(query.limit, 'Limit', 100);

    req.validated = { query: { search, status, page, limit } };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

module.exports = {
  CATEGORY_STATUSES,
  validateCategoryBody,
  validateCategoryId,
  validateListCategories
};