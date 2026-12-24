'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { runMigration, tableDefinition, typeInfo } = require('./migration-test-utils');
const migration = require('../src/database/migrations/015-create-subscriptions');

test('subscription creation migration defines the final status enum and self-reference', async () => {
  const calls = await runMigration(migration);
  const table = tableDefinition(calls, 'subscriptions');
  assert.deepEqual(typeInfo(table.status).values, [
    'active', 'inactive', 'cancel', 'switched'
  ]);
  assert.equal(typeInfo(table.switched_to_subscription_id).key, 'BIGINT.UNSIGNED');
  assert.equal(table.switched_to_subscription_id.references.model, 'subscriptions');
  assert.equal(table.switched_to_subscription_id.onDelete, 'SET NULL');
  assert.equal(table.current_period_start.allowNull, true);
  assert.equal(table.current_period_end.allowNull, true);
  assert.equal(table.cancel_at_period_end.defaultValue, false);
});
