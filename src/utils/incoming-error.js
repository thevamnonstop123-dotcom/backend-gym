'use strict';

const { logRequestError } = require('./safe-error-log');

function incomingError(error) {
  logRequestError(error);
  const status = Number.isInteger(error?.statusCode) && error.statusCode >= 400 && error.statusCode < 500
    ? error.statusCode : 500;
  return {
    status,
    message: status === 500 ? 'An unexpected error occurred.' : 'The request could not be completed.'
  };
}

module.exports = incomingError;
