'use strict';

const helmet = require('helmet');
const { nodeEnv } = require('../config/env');

function createSecurityHeaders({ environment = nodeEnv } = {}) {
  const isProduction = environment === 'production';

  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: isProduction ? [] : null
      }
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    hsts: isProduction
      ? { maxAge: 15552000, includeSubDomains: false, preload: false }
      : false,
    referrerPolicy: { policy: 'no-referrer' }
  });
}

function preventSensitiveCaching(req, res, next) {
  if (/^\/api\/(auth|roles|staff|users)(?:\/|$)/.test(req.path)) {
    res.set('Cache-Control', 'no-store');
  }
  next();
}

module.exports = { createSecurityHeaders, preventSensitiveCaching };
