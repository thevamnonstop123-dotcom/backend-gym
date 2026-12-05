'use strict';

const { getCorsConfig } = require('../../config/env');
const { markSafeApplicationError } = require('../../utils/safe-error-log');

const CSRF_HEADER_NAME = 'x-csrf-protection';
const CSRF_HEADER_VALUE = '1';

function csrfError() {
  const error = new Error('Request origin could not be verified.');
  error.status = 403;
  error.code = 'CSRF_REJECTED';
  return markSafeApplicationError(error);
}

function originFromHeader(value, allowPath) {
  if (typeof value !== 'string' || value === '' || value === 'null') {
    return null;
  }
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      return null;
    }
    if (!allowPath && (parsed.pathname !== '/' || parsed.search || parsed.hash || parsed.origin !== value)) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function createAuthCsrfProtection({ allowedOrigins = getCorsConfig().allowedOrigins } = {}) {
  const trustedOrigins = new Set(allowedOrigins);

  return function authCsrfProtection(req, _res, next) {
    if (req.get(CSRF_HEADER_NAME) !== CSRF_HEADER_VALUE) {
      next(csrfError());
      return;
    }

    const originHeader = req.get('origin');
    const refererHeader = req.get('referer');
    const origin = originHeader === undefined ? null : originFromHeader(originHeader, false);
    const refererOrigin = refererHeader === undefined ? null : originFromHeader(refererHeader, true);

    if (
      (originHeader !== undefined && !origin) ||
      (refererHeader !== undefined && !refererOrigin) ||
      (origin && refererOrigin && origin !== refererOrigin) ||
      (origin && !trustedOrigins.has(origin)) ||
      (!origin && refererOrigin && !trustedOrigins.has(refererOrigin))
    ) {
      next(csrfError());
      return;
    }

    // Header-only requests are deliberate non-browser clients; the required header remains mandatory.
    next();
  };
}

module.exports = {
  CSRF_HEADER_NAME,
  CSRF_HEADER_VALUE,
  createAuthCsrfProtection,
  originFromHeader
};
