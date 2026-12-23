'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { runMigration, tableDefinition, typeInfo } = require('./migration-test-utils');
const migration = require('../src/database/migrations/016-create-payments');

test('payment creation migration includes final Baka fields and exact legacy-compatible widths', async () => {
  const calls = await runMigration(migration);
  const table = tableDefinition(calls, 'payments');
  for (const field of [
    'stripe_invoice_id',
    'stripe_payment_intent_id',
    'payment_proof_url',
    'settled_from_payment_id',
    'settled_from_receipt_no',
    'mobile_provider'
  ]) {
    assert.ok(table[field], field);
  }
  assert.deepEqual(typeInfo(table.reference_id).args, [120]);
  assert.deepEqual(typeInfo(table.item_name_snapshot).args, [255]);
  assert.equal(table.remaining_amount.defaultValue, 0.0);
  assert.equal(table.currency, undefined);
});
