'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { runMigration } = require('./migration-test-utils');
const migration = require('../src/database/migrations/025-notification-events');

test('notification migration adds unique event identity, archive state and recipient lookup', async () => {
  const calls = await runMigration(migration);
  const adds = calls.filter(call => call.method === 'addColumn');
  assert.ok(adds.some(call => call.args[0] === 'notifications' && call.args[1] === 'event_key' && call.args[2].allowNull));
  assert.ok(adds.some(call => call.args[0] === 'notifications' && call.args[1] === 'archived_at' && call.args[2].allowNull));
  assert.ok(calls.some(call => call.method === 'addIndex' && call.args[1].includes('event_key') && call.args[2].unique));
  assert.ok(calls.some(call => call.method === 'addIndex' && call.args[0] === 'notification_recipients' && call.args[1][0] === 'recipient_user_id'));
  assert.ok(calls.some(call => call.method === 'changeColumn' && call.args[1] === 'target_role' && call.args[2].allowNull));
  const category = calls.find(call => call.method === 'changeColumn' && call.args[1] === 'category');
  assert.deepEqual(category.args[2].type.values, ['stripe', 'announcement', 'report', 'class_timetable', 'subscription', 'payment', 'booking']);
});
