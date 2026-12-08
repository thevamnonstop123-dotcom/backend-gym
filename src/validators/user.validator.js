'use strict';

const { isApiAssignableRole } = require('../constants/rbac/api-assignable-roles');
const { normalizeEmail } = require('../utils/email');
const { validatePassword } = require('../utils/password');
const { markSafeApplicationError } = require('../utils/safe-error-log');

const ALLOWED_FIELDS = new Set(['email', 'password', 'role']);

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = 'VALIDATION_ERROR';
  return markSafeApplicationError(error);
}

function adminProvisioningError() {
  const error = new Error('Admin accounts can only be created through the trusted local CLI.');
  error.status = 403;
  error.code = 'ADMIN_PROVISIONING_FORBIDDEN';
  return markSafeApplicationError(error);
}

function validateCreateUser(req, _res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    next(validationError('Request body must be an object.'));
    return;
  }

  if (Object.keys(body).some((field) => !ALLOWED_FIELDS.has(field))) {
    next(validationError('Request body contains unsupported fields.'));
    return;
  }

  try {
    if (typeof body.role !== 'string' || !Object.values(require('../constants/rbac/roles')).includes(body.role)) {
      throw new RangeError('Role must be a valid system role.');
    }

    if (!isApiAssignableRole(body.role)) {
      next(adminProvisioningError());
      return;
    }

    const email = normalizeEmail(body.email);
    validatePassword(body.password);
    req.validated = { body: { email, password: body.password, role: body.role } };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

function validateUnlinkedUsers(req, _res, next) {
  const query = req.query || {};
  if (Object.keys(query).some((key) => key !== 'page' && key !== 'limit')) {
    next(validationError('Query contains unsupported fields.'));
    return;
  }

  try {
    const parse = (value, name, fallback, max) => {
      if (value === undefined) return fallback;
      if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) throw new RangeError(`${name} must be a positive integer.`);
      const number = Number(value);
      if (!Number.isSafeInteger(number) || number > max) throw new RangeError(`${name} is outside the supported range.`);
      return number;
    };
    const page = parse(query.page, 'Page', 1, Number.MAX_SAFE_INTEGER);
    const limit = parse(query.limit, 'Limit', 10, 100);
    if (!Number.isSafeInteger((page - 1) * limit)) throw new RangeError('Page and limit produce an unsafe offset.');
    req.validated = { query: { page, limit } };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

module.exports = { validateCreateUser, validateUnlinkedUsers };
