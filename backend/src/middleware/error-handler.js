'use strict';

const env = require('../config/env');

function errorHandler(error, _req, res, _next) {
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
    ? error.status
    : 500;
  const isProduction = env.nodeEnv === 'production';

  if (!isProduction) {
    console.error(error);
  }

  res.status(status).json({
    error: {
      code: error.code || (status === 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR'),
      message: isProduction && status === 500
        ? 'An unexpected error occurred.'
        : (error.message || 'An unexpected error occurred.')
    }
  });
}

module.exports = errorHandler;
