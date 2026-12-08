'use strict';

const { rateLimit } = require('express-rate-limit');

const AUTH_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_RATE_LIMIT = 20;
const REFRESH_RATE_LIMIT = 60;

function createAuthRateLimiter({ limit, windowMs = AUTH_RATE_LIMIT_WINDOW_MS, ...overrides }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipFailedRequests: false,
    handler(_req, res) {
      res.status(429).json({
        error: {
          code: 'AUTH_RATE_LIMITED',
          message: 'Too many authentication requests. Please try again later.'
        }
      });
    },
    ...overrides
  });
}

function createLoginRateLimiter(overrides = {}) {
  return createAuthRateLimiter({ limit: LOGIN_RATE_LIMIT, ...overrides });
}

function createRefreshRateLimiter(overrides = {}) {
  return createAuthRateLimiter({ limit: REFRESH_RATE_LIMIT, ...overrides });
}

module.exports = {
  AUTH_RATE_LIMIT_WINDOW_MS,
  LOGIN_RATE_LIMIT,
  REFRESH_RATE_LIMIT,
  createLoginRateLimiter,
  createRefreshRateLimiter
};
