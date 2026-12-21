'use strict';

const { getSafeApplicationError, logRequestError } = require('../../utils/safe-error-log');

function errorHandler(error, _req, res, _next) {
  const safeError = getSafeApplicationError(error);
  const responseError = safeError || {
    status: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred.',
  };

  logRequestError(error);

  res.status(responseError.status).json({
    error: {
      code: responseError.code,
      message: responseError.message,
    },
  });
}

module.exports = errorHandler;
