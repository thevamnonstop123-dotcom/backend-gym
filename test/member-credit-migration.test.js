'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { runMigration, tableDefinition, typeInfo } = require('./migration-test-utils');
const migration = require('../src/database/migrations/005-create-members');

test('member creation migration includes the final credit-balance default', async () => {
  const calls = await runMigration(migration);
  const creditBalance = tableDefinition(calls, 'members').credit_balance;
  assert.equal(typeInfo(creditBalance).key, 'DECIMAL');
  assert.deepEqual(typeInfo(creditBalance).args, [12, 2]);
  assert.equal(creditBalance.allowNull, false);
  assert.equal(creditBalance.defaultValue, 0.0);
});
