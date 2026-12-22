'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const migration = require('../src/database/source-migrations/20261222000002-reconcile-baka-payment');
test('payment reconciliation adds missing Baka fields and preserves baseline snapshot columns', async () => {
  const calls = [];
  const S = { DECIMAL: (a, b) => `DECIMAL(${a},${b})`, TEXT: size => `TEXT(${size})`, BIGINT: { UNSIGNED: 'BIGINT UNSIGNED' }, STRING: size => `STRING(${size})`, ENUM: (...values) => values };
  await migration.up({ addColumn: async (...args) => calls.push(args), changeColumn: async (...args) => calls.push(args) }, S);
  assert.deepEqual(calls.map(call => call[1]), ['remaining_amount', 'payment_proof_url', 'settled_from_payment_id', 'settled_from_receipt_no', 'mobile_provider', 'item_name_snapshot', 'payment_type']);
  assert.equal(calls[2][2].references.model, 'payments');
  assert.ok(calls[6][2].type.includes('class')); 
  await assert.rejects(() => migration.down(), /data-preserving/);
});
