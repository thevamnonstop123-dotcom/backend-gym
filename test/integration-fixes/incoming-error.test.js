'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const incomingError = require('../../src/utils/incoming-error');

test('incoming errors do not disclose database or application messages', () => {
  const original = console.error;
  const logs = [];
  console.error = (...args) => logs.push(args);
  try {
    const error = Object.assign(new Error('private SQL details'), { statusCode: 500, original: { sqlMessage: 'private SQL details' } });
    assert.deepEqual(incomingError(error), { status: 500, message: 'An unexpected error occurred.' });
    const invalid = Object.assign(new Error('sensitive input'), { statusCode: 400 });
    assert.deepEqual(incomingError(invalid), { status: 400, message: 'The request could not be completed.' });
    assert.doesNotMatch(JSON.stringify(logs), /private SQL details|sensitive input/);
  } finally { console.error = original; }
});
