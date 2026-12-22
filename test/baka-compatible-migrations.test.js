'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const pending = require('../src/database/migrations/20261214030000-add-pending-registration-data-to-payments');
const code = require('../src/database/migrations/20261214015409-add-subscription-code-to-subscriptions');
const partial = require('../src/database/migrations/20261214150000-add-partial-payment-status');
test('Baka migrations extend baseline payments and subscriptions', async () => {
  const calls = [];
  const qi = { describeTable: async () => ({}), addColumn: async (...args) => calls.push(['add', ...args]), changeColumn: async (...args) => calls.push(['change', ...args]) };
  const S = { JSON: 'JSON', STRING: size => `STRING(${size})`, ENUM: (...values) => values };
  await pending.up(qi, S); await code.up(qi, S); await partial.up(qi, S);
  assert.equal(calls[0][1], 'payments'); assert.equal(calls[0][2], 'pending_registration_data'); assert.equal(calls[0][3].type, 'JSON');
  assert.equal(calls[1][1], 'subscriptions'); assert.equal(calls[1][2], 'subscription_code'); assert.equal(calls[1][3].unique, true);
  assert.equal(calls[2][1], 'payments'); assert.equal(calls[2][2], 'status'); assert.ok(calls[2][3].type.includes('partial'));
});
