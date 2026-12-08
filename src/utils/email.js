'use strict';

function normalizeEmail(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Email must be a string.');
  }

  const email = value.trim().toLowerCase();
  if (email.length === 0 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RangeError('Enter a valid email address.');
  }

  return email;
}

module.exports = { normalizeEmail };
