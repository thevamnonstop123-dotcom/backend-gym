'use strict';

const ROLES = require('../constants/roles');
const { normalizeEmail } = require('../utils/email');
const { validatePassword } = require('../utils/password');

const ALLOWED_FIELDS = new Set(['email', 'password', 'role']);
const SYSTEM_ROLE_NAMES = new Set(Object.values(ROLES));

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = 'VALIDATION_ERROR';
  return error;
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
    if (typeof body.role !== 'string' || !SYSTEM_ROLE_NAMES.has(body.role)) {
      throw new RangeError('Role must be a valid system role.');
    }

    const email = normalizeEmail(body.email);
    validatePassword(body.password);
    req.validated = { body: { email, password: body.password, role: body.role } };
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

module.exports = { validateCreateUser };
