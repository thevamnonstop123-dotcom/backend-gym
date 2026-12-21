'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { inclusiveEndDate, effectiveStartDate } = require('../src/utils/dateTime');

test('day and month durations use inclusive calendar dates', () => {
  assert.equal(inclusiveEndDate('2027-01-01', { days: 30 }), '2027-01-30');
  assert.equal(inclusiveEndDate('2028-01-31', { months: 1 }), '2028-02-28');
  assert.equal(inclusiveEndDate('2028-02-01', { months: 1 }), '2028-02-29');
  assert.equal(inclusiveEndDate('2027-02-01', { months: 1 }), '2027-02-28');
});

test('effective registration start is the later Yangon date', () => {
  const settledAt = new Date('2027-01-01T20:00:00Z');
  assert.equal(effectiveStartDate(settledAt, '2027-01-01'), '2027-01-02');
  assert.equal(effectiveStartDate(settledAt, '2027-02-01'), '2027-02-01');
  assert.throws(() => effectiveStartDate(settledAt, '2027-02-30'));
});
