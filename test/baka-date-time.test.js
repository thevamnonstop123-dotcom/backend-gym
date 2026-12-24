'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { toMyanmarDateOnly } = require('../src/utils/dateTime');
test('Baka business date uses the Yangon calendar day', () => {
  assert.equal(toMyanmarDateOnly(new Date('2026-12-31T17:29:59.000Z')), '2026-12-31');
  assert.equal(toMyanmarDateOnly(new Date('2026-12-31T17:30:00.000Z')), '2027-01-01');
});
