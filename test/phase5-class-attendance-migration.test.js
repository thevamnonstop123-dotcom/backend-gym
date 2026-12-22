'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { runMigration, tableDefinition } = require('./migration-test-utils');
const migration = require('../src/database/migrations/018-create-class-attendance');

test('class attendance uses the final guest fields and unique member index', async () => {
  const calls = await runMigration(migration);
  const table = tableDefinition(calls, 'class_attendance');
  assert.equal(table.guest_name.allowNull, true);
  assert.equal(table.guest_phone.allowNull, true);
  assert.equal(table.guest_id, undefined);
  assert.equal(table.member_id.allowNull, true);

  const uniqueIndex = calls.find((call) =>
    call.method === 'addIndex' &&
    call.args[0] === 'class_attendance' &&
    call.args[2].unique
  );
  assert.deepEqual(uniqueIndex.args[1], ['attendance_date', 'class_id', 'member_id']);
  assert.equal(uniqueIndex.args[2].name, 'uq_class_attendance_date_class_member');
});

test('class attendance defines the unique guest phone index in reference column order', async () => {
  const calls = await runMigration(migration);
  const index = calls.find((call) =>
    call.method === 'addIndex' &&
    call.args[0] === 'class_attendance' &&
    call.args[2].name === 'uq_class_attendance_date_class_guest_phone'
  );
  assert.ok(index, 'guest phone index must be defined');
  assert.deepEqual(index.args[1], ['attendance_date', 'class_id', 'guest_phone']);
  assert.equal(index.args[2].unique, true);
});
