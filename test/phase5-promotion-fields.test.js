'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { runMigration, tableDefinition, typeInfo } = require('./migration-test-utils');
const migration = require('../src/database/migrations/009-create-promotions');

test('promotions create migration includes final Baka identifiers and signed fields', async () => {
  const calls = await runMigration(migration);
  const table = tableDefinition(calls, 'promotions');
  assert.equal(typeInfo(table.stripe_coupon_id).key, 'STRING');
  assert.deepEqual(typeInfo(table.stripe_coupon_id).args, [100]);
  assert.equal(typeInfo(table.stripe_promo_code_id).key, 'STRING');
  assert.equal(typeInfo(table.bonus_days).key, 'INTEGER');
  assert.equal(typeInfo(table.max_uses).key, 'INTEGER');

  const codeIndex = calls.find((call) => call.method === 'addIndex');
  assert.deepEqual(codeIndex.args[1], ['code']);
  assert.equal(codeIndex.args[2].name, 'promotions_code_unique');
  assert.equal(codeIndex.args[2].unique, true);
});
