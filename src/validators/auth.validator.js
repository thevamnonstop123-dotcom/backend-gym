'use strict';

const { normalizeEmail } = require('../utils/email');
const { validatePassword } = require('../utils/password');
const { markSafeApplicationError } = require('../utils/safe-error-log');

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = 'VALIDATION_ERROR';
  return markSafeApplicationError(error);
}

function validateLogin(req, _res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    next(validationError('Request body must be an object.'));
    return;
  }

  try {
    req.validated = {
      body: {
        email: normalizeEmail(body.email),
        password: body.password
      }
    };
    validatePassword(req.validated.body.password);
    next();
  } catch (error) {
    next(validationError(error.message));
  }
}

module.exports = { validateLogin };
