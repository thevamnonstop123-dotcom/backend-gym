'use strict';

const ROLES = require('../constants/rbac/roles');
const { isApiAssignableRole } = require('../constants/rbac/api-assignable-roles');
const { normalizeEmail } = require('../utils/email');
const { validatePassword } = require('../utils/password');
const { markSafeApplicationError } = require('../utils/safe-error-log');

const STAFF_FIELDS = new Set(['fullName', 'phone', 'contactEmail', 'position', 'hireDate', 'salaryType', 'baseSalary', 'account']);
const UPDATE_FIELDS = new Set(['fullName', 'phone', 'contactEmail', 'position', 'hireDate', 'salaryType', 'baseSalary']);
const ROLE_CHANGE_FIELDS = new Set(['role']);
const LIST_QUERY_FIELDS = new Set(['search', 'status', 'page', 'limit']);
const ACCOUNT_FIELDS = Object.freeze({
  none: new Set(['mode']),
  new: new Set(['mode', 'email', 'password', 'role']),
  existing: new Set(['mode', 'userId'])
});
const SYSTEM_ROLE_NAMES = new Set(Object.values(ROLES));
const SALARY_TYPES = new Set(['monthly', 'daily', 'hourly']);
const MAX_USER_ID = 4294967295;

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = 'VALIDATION_ERROR';
  return markSafeApplicationError(error);
}

function adminProvisioningError() {
  const error = new Error('Admin accounts can only be provisioned through the trusted local CLI.');
  error.status = 403;
  error.code = 'ADMIN_PROVISIONING_FORBIDDEN';
  return markSafeApplicationError(error);
}

function adminRoleChangeError() {
  const error = new Error('Admin account roles cannot be changed through the API.');
  error.status = 403;
  error.code = 'ADMIN_ROLE_CHANGE_FORBIDDEN';
  return markSafeApplicationError(error);
}

function validateText(value, fieldName, maximumLength, { required = false, allowEmpty = false } = {}) {
  if (value === undefined || value === null) {
    if (required) {
      throw new TypeError(`${fieldName} is required.`);
    }
    return null;
  }

  if (typeof value !== 'string') {
    throw new TypeError(`${fieldName} must be a string.`);
  }

  const text = value.trim();
  if (text.length === 0) {
    if (allowEmpty) {
      return '';
    }
    throw new RangeError(`${fieldName} must not be empty.`);
  }

  if (Array.from(text).length > maximumLength) {
    throw new RangeError(`${fieldName} must not exceed ${maximumLength} characters.`);
  }

  return text;
}

function validatePhone(value, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) {
      throw new TypeError('Phone is required.');
    }
    return null;
  }

  if (typeof value !== 'string') {
    throw new TypeError('Phone must be a string.');
  }

  if (!/^09\d{9}$/.test(value)) {
    throw new RangeError('Phone must be exactly 11 ASCII digits and start with 09.');
  }

  return value;
}

function validateHireDate(value, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) {
      throw new TypeError('Hire date is required.');
    }
    return null;
  }

  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError('Hire date must use YYYY-MM-DD format.');
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new RangeError('Hire date must be a valid calendar date.');
  }

  if (value > new Date().toISOString().slice(0, 10)) {
    throw new RangeError('Hire date cannot be in the future.');
  }

  return value;
}

function validateSalaryFields(body, { required = false } = {}) {
  const hasSalaryType = Object.hasOwn(body, 'salaryType');
  const hasBaseSalary = Object.hasOwn(body, 'baseSalary');

  if (!hasSalaryType && !hasBaseSalary) {
    if (required) {
      throw new TypeError('Salary type is required.');
    }
    return { salaryType: null, baseSalary: null };
  }

  if (!hasSalaryType) {
    throw new TypeError('Salary type is required.');
  }

  if (!hasBaseSalary) {
    throw new TypeError('Base salary is required.');
  }

  const { salaryType, baseSalary } = body;
  if (salaryType === null && baseSalary === null) {
    if (required) {
      throw new TypeError('Salary type is required.');
    }
    return { salaryType: null, baseSalary: null };
  }

  if (typeof salaryType !== 'string' || !SALARY_TYPES.has(salaryType)) {
    throw new RangeError('Salary type must be monthly, daily, or hourly.');
  }

  if (typeof baseSalary !== 'string' || !/^\d{1,10}(?:\.\d{1,2})?$/.test(baseSalary)) {
    throw new RangeError('Base salary must be a non-negative decimal amount with up to 10 integer digits and 2 decimal places.');
  }

  const [integer, fraction = ''] = baseSalary.split('.');
  return {
    salaryType,
    baseSalary: `${integer}.${fraction.padEnd(2, '0')}`
  };
}

function normalizeEmploymentFields(body) {
  return {
    fullName: validateText(body.fullName, 'Full name', 150, { required: true }),
    phone: validatePhone(body.phone, { required: true }),
    contactEmail: body.contactEmail === undefined || body.contactEmail === null
      ? null
      : normalizeEmail(body.contactEmail),
    position: validateText(body.position, 'Position', 100, { required: true }),
    hireDate: validateHireDate(body.hireDate, { required: true }),
    ...validateSalaryFields(body, { required: true })
  };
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

function validateAccount(account) {
  if (!account || typeof account !== 'object' || Array.isArray(account)) {
    throw new TypeError('Account must be an object.');
  }

  const fields = ACCOUNT_FIELDS[account.mode];
  if (!fields) {
    throw new RangeError('Account mode must be none, new, or existing.');
  }

  if (Object.keys(account).some((field) => !fields.has(field))) {
    throw new RangeError('Account contains unsupported fields for its mode.');
  }

  if (account.mode === 'none') {
    return { mode: 'none' };
  }

  if (account.mode === 'new') {
    if (typeof account.role !== 'string' || !SYSTEM_ROLE_NAMES.has(account.role)) {
      throw new RangeError('Role must be a valid system role.');
    }
    if (!isApiAssignableRole(account.role)) {
      throw adminProvisioningError();
    }

    const email = normalizeEmail(account.email);
    validatePassword(account.password);
    return { mode: 'new', email, password: account.password, role: account.role };
  }

  if (!Number.isSafeInteger(account.userId) || account.userId < 1 || account.userId > MAX_USER_ID) {
    throw new RangeError('User ID must be a positive integer.');
  }

  return { mode: 'existing', userId: account.userId };
}

function validateCreateStaff(req, _res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    next(validationError('Request body must be an object.'));
    return;
  }

  if (Object.keys(body).some((field) => !STAFF_FIELDS.has(field))) {
    next(validationError('Request body contains unsupported fields.'));
    return;
  }

  try {
    req.validated = { body: { ...normalizeEmploymentFields(body), account: validateAccount(body.account) } };
    next();
  } catch (error) {
    next(error.code === 'ADMIN_PROVISIONING_FORBIDDEN' ? error : validationError(error.message));
  }
}

function validateListStaff(req, _res, next) {
  const query = req.query || {};
  if (Object.keys(query).some((field) => !LIST_QUERY_FIELDS.has(field))) {
    next(validationError('Query contains unsupported fields.'));
    return;
  }

  try {
    const normalizedSearch = query.search === undefined ? null : validateText(query.search, 'Search', 100, { allowEmpty: true });
    const search = normalizedSearch || null;
    const status = query.status === undefined ? null : query.status;
    if (status !== null && status !== 'Active' && status !== 'Inactive') {
      throw new RangeError('Status must be Active or Inactive.');
    }

    const page = query.page === undefined ? 1 : parsePositiveInteger(query.page, 'Page');
    const limit = query.limit === undefined ? 10 : parsePositiveInteger(query.limit, 'Limit', 100);
    const offset = (page - 1) * limit;
    if (!Number.isSafeInteger(offset)) {
      throw new RangeError('Page and limit produce an unsafe offset.');
    }

    req.validated = { query: { search, status, page, limit } };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateStaffId(req, _res, next) {
  try {
    req.validated = {
      ...(req.validated || {}),
      params: { staffId: parsePositiveInteger(req.params?.staffId, 'Staff ID', MAX_USER_ID) }
    };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateUpdateStaff(req, _res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    next(validationError('Request body must be an object.'));
    return;
  }

  if (Object.keys(body).some((field) => !UPDATE_FIELDS.has(field))) {
    next(validationError('Request body contains unsupported fields.'));
    return;
  }

  try {
    req.validated = {
      ...(req.validated || {}),
      body: normalizeEmploymentFields(body)
    };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateChangeStaffRole(req, _res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    next(validationError('Request body must be an object.'));
    return;
  }
  if (Object.keys(body).some((field) => !ROLE_CHANGE_FIELDS.has(field))) {
    next(validationError('Request body contains unsupported fields.'));
    return;
  }

  try {
    if (typeof body.role !== 'string' || !SYSTEM_ROLE_NAMES.has(body.role)) {
      throw new RangeError('Role must be a valid system role.');
    }
    if (!isApiAssignableRole(body.role)) {
      next(adminRoleChangeError());
      return;
    }
    req.validated = { ...(req.validated || {}), body: { role: body.role } };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateAssignStaffAccount(req, _res, next) {
  const mode = req.body && typeof req.body === 'object' ? req.body.mode : undefined;
  if (mode !== 'new' && mode !== 'existing') {
    next(validationError('Account mode must be new or existing for staff account assignment.'));
    return;
  }

  try {
    req.validated = { ...(req.validated || {}), body: validateAccount(req.body) };
    next();
  } catch (error) {
    next(error.code === 'ADMIN_PROVISIONING_FORBIDDEN' ? error : validationError(error.message));
  }
}

function validateStaffStatus(req, _res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || !Object.hasOwn(body, 'status')) {
    next(validationError('Request body must contain only status.'));
    return;
  }
  if (body.status !== 'Active' && body.status !== 'Inactive') {
    next(validationError('Status must be Active or Inactive.'));
    return;
  }
  req.validated = { ...(req.validated || {}), body: { status: body.status } };
  next();
}

module.exports = {
  validateAssignStaffAccount,
  validateChangeStaffRole,
  validateCreateStaff,
  validateListStaff,
  validateStaffId,
  validateStaffStatus,
  validateUpdateStaff
};
