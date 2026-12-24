'use strict';

const ROLES = require('../../constants/rbac/roles');
const { markSafeApplicationError } = require('../../utils/safe-error-log');

const SYSTEM_ROLE_NAMES = new Set(Object.values(ROLES));

class AuthorizationRequiredError extends Error {
  constructor() {
    super('Authentication is required.');
    this.status = 401;
    this.code = 'AUTHENTICATION_REQUIRED';
    markSafeApplicationError(this);
  }
}

class AuthorizationForbiddenError extends Error {
  constructor() {
    super('You do not have permission to perform this action.');
    this.status = 403;
    this.code = 'FORBIDDEN';
    markSafeApplicationError(this);
  }
}

function authorize(...allowedRoles) {
  if (
    allowedRoles.length === 0 ||
    allowedRoles.some((role) => typeof role !== 'string' || !SYSTEM_ROLE_NAMES.has(role))
  ) {
    throw new TypeError('authorize requires one or more valid system roles.');
  }

  const permittedRoles = new Set(allowedRoles);

  return function authorizeRequest(req, _res, next) {
    if (!req.user) {
      next(new AuthorizationRequiredError());
      return;
    }

    const rawRole = req.user.role;
    const currentRole =
      typeof rawRole === 'string'
        ? rawRole
        : typeof rawRole?.name === 'string'
          ? rawRole.name
          : typeof req.user.role_name === 'string'
            ? req.user.role_name
            : null;

    if (!currentRole || !SYSTEM_ROLE_NAMES.has(currentRole)) {
      next(new AuthorizationRequiredError());
      return;
    }

    if (!permittedRoles.has(currentRole)) {
      next(new AuthorizationForbiddenError());
      return;
    }

    next();
  };
}

module.exports = authorize;
module.exports.AuthorizationForbiddenError = AuthorizationForbiddenError;
module.exports.AuthorizationRequiredError = AuthorizationRequiredError;
