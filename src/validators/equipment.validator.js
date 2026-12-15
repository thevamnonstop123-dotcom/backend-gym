'use strict';

const { markSafeApplicationError } = require('../utils/safe-error-log');

const CONDITION_STATUSES = Object.freeze(['Good', 'NeedsRepair', 'OutOfService']);
const EQUIPMENT_FIELDS = new Set([
  'name',
  'quantity',
  'conditionStatus',
  'lastMaintenanceOn',
  'nextMaintenanceOn',
  'notes'
]);
const LIST_QUERY_FIELDS = new Set(['search', 'condition', 'page', 'limit']);
const NAME_MAX_LENGTH = 120;
const NOTES_MAX_LENGTH = 2000;
const MAX_QUANTITY = 4294967295; // INT UNSIGNED

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = 'VALIDATION_ERROR';
  return markSafeApplicationError(error);
}

function validateName(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Name is required.');
  }
  const name = value.trim();
  if (name.length === 0) {
    throw new RangeError('Name must not be empty.');
  }
  if (Array.from(name).length > NAME_MAX_LENGTH) {
    throw new RangeError(`Name must not exceed ${NAME_MAX_LENGTH} characters.`);
  }
  return name;
}

function validateQuantity(value) {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new TypeError('Quantity must be a whole number.');
  }
  if (value < 0) {
    throw new RangeError('Quantity must be 0 or greater.');
  }
  if (value > MAX_QUANTITY) {
    throw new RangeError('Quantity is outside the supported range.');
  }
  return value;
}

function validateCondition(value) {
  if (typeof value !== 'string' || !CONDITION_STATUSES.includes(value)) {
    throw new RangeError('Condition must be Good, NeedsRepair, or OutOfService.');
  }
  return value;
}

function validateOptionalDate(value, label) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError(`${label} must use YYYY-MM-DD format.`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new RangeError(`${label} must be a valid calendar date.`);
  }
  return value;
}

function validateNotes(value) {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new TypeError('Notes must be a string.');
  }
  const notes = value.trim();
  if (notes.length === 0) {
    return null;
  }
  if (Array.from(notes).length > NOTES_MAX_LENGTH) {
    throw new RangeError(`Notes must not exceed ${NOTES_MAX_LENGTH} characters.`);
  }
  return notes;
}

function normalizeEquipmentBody(body) {
  const lastMaintenanceOn = validateOptionalDate(body.lastMaintenanceOn, 'Last maintenance date');
  const nextMaintenanceOn = validateOptionalDate(body.nextMaintenanceOn, 'Next maintenance date');

  if (lastMaintenanceOn && nextMaintenanceOn && nextMaintenanceOn < lastMaintenanceOn) {
    throw new RangeError('Next maintenance date must be on or after the last maintenance date.');
  }

  return {
    name: validateName(body.name),
    quantity: validateQuantity(body.quantity),
    conditionStatus: validateCondition(body.conditionStatus),
    lastMaintenanceOn,
    nextMaintenanceOn,
    notes: validateNotes(body.notes)
  };
}

function validateEquipmentBody(req, _res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    next(validationError('Request body must be an object.'));
    return;
  }
  if (Object.keys(body).some((field) => !EQUIPMENT_FIELDS.has(field))) {
    next(validationError('Request body contains unsupported fields.'));
    return;
  }

  try {
    req.validated = { ...(req.validated || {}), body: normalizeEquipmentBody(body) };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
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

function validateEquipmentId(req, _res, next) {
  try {
    req.validated = {
      ...(req.validated || {}),
      params: { equipmentId: parsePositiveInteger(req.params?.equipmentId, 'Equipment ID') }
    };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateListEquipment(req, _res, next) {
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

    let condition = null;
    if (query.condition !== undefined && query.condition !== '') {
      condition = validateCondition(query.condition);
    }

    const page = query.page === undefined ? 1 : parsePositiveInteger(query.page, 'Page');
    const limit = query.limit === undefined ? 10 : parsePositiveInteger(query.limit, 'Limit', 100);
    if (!Number.isSafeInteger((page - 1) * limit)) {
      throw new RangeError('Page and limit produce an unsafe offset.');
    }

    req.validated = { query: { search, condition, page, limit } };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

module.exports = {
  CONDITION_STATUSES,
  validateEquipmentBody,
  validateEquipmentId,
  validateListEquipment
};