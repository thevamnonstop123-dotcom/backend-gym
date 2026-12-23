'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { runMigration, tableDefinition, typeInfo } = require('./migration-test-utils');
const migration = require('../src/database/migrations/016-create-payments');

test('payment creation migration preserves Baka settlement fields without currency history', async () => {
  const calls = await runMigration(migration);
  const table = tableDefinition(calls, 'payments');
  for (const field of [
    'remaining_amount',
    'payment_proof_url',
    'settled_from_payment_id',
    'settled_from_receipt_no',
    'mobile_provider'
  ]) {
    assert.ok(table[field], field);
  }
  assert.equal(table.settled_from_payment_id.references.model, 'payments');
  assert.equal(table.settled_from_payment_id.onDelete, 'SET NULL');
  assert.equal(table.remaining_amount.defaultValue, 0.0);
  assert.equal(table.currency, undefined);
  assert.equal(table.print_count, undefined);
  assert.equal(typeInfo(table.payment_type).values.at(-1), 'class');
});
