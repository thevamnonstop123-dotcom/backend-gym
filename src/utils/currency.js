'use strict';

function requireMmk(value) {
  const currency = String(value ?? 'MMK').trim().toUpperCase();
  if (currency !== 'MMK') {
    const error = new Error('New transactions must use MMK.');
    error.statusCode = 400;
    throw error;
  }
  return currency;
}
module.exports = { requireMmk };
