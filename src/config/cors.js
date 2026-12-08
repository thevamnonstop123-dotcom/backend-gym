'use strict';

const { getCorsConfig } = require('./env');

const CORS_METHODS = Object.freeze(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);
const CORS_ALLOWED_HEADERS = Object.freeze([
  'Authorization',
  'Content-Type',
  'X-CSRF-Protection'
]);
const CORS_EXPOSED_HEADERS = Object.freeze(['RateLimit', 'Retry-After']);

function createCorsOptions({ allowedOrigins = getCorsConfig().allowedOrigins } = {}) {
  const trustedOrigins = new Set(allowedOrigins);

  return {
    origin(origin, callback) {
      if (origin === undefined) {
        callback(null, false);
        return;
      }
      callback(null, trustedOrigins.has(origin) ? origin : false);
    },
    credentials: true,
    methods: CORS_METHODS,
    allowedHeaders: CORS_ALLOWED_HEADERS,
    exposedHeaders: CORS_EXPOSED_HEADERS,
    optionsSuccessStatus: 204
  };
}

module.exports = {
  CORS_ALLOWED_HEADERS,
  CORS_EXPOSED_HEADERS,
  CORS_METHODS,
  createCorsOptions
};
