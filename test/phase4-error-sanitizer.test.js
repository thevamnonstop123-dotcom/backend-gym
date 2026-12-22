'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sanitize = require('../src/middleware/sanitize-teammate-errors');
test('teammate responses hide unexpected server errors while preserving 4xx details', () => {
  let body; const res = { statusCode: 500, json(value) { body = value; return this; } };
  sanitize({}, res, () => {});
  res.json({ message: 'secret SQL text', error: 'database credentials' });
  assert.deepEqual(body, { message: 'An unexpected error occurred.', error: 'An unexpected error occurred.' });
  res.json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'secret SQL text' } });
  assert.deepEqual(body, { error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' } });
  res.statusCode = 400; res.json({ message: 'Invalid amount', error: 'Invalid amount' });
  assert.deepEqual(body, { message: 'Invalid amount', error: 'Invalid amount' });
});
