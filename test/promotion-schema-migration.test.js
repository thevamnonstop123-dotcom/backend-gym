'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { runMigration, tableDefinition, typeInfo } = require('./migration-test-utils');
const migration = require('../src/database/migrations/009-create-promotions');

test('promotion creation migration defines both final benefit fields and history', async () => {
  const calls = await runMigration(migration);
  const table = tableDefinition(calls, 'promotions');
  assert.equal(typeInfo(table.description).key, 'JSON');
  assert.equal(typeInfo(table.plan_benefits).key, 'JSON');
  assert.equal(typeInfo(table.announced_at).key, 'DATE');
  assert.equal(typeInfo(table.history).key, 'JSON');
  assert.equal(table.discount_type, undefined);
  assert.equal(table.discount_value, undefined);
});
