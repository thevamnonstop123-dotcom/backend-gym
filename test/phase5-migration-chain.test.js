'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runMigration } = require('./migration-test-utils');

const backendDirectory = path.join(__dirname, '..');
const migrationDir = path.join(backendDirectory, 'src/database/migrations');
const expectedMigrations = [
  '001-create-roles.js',
  '002-create-users.js',
  '003-create-staff.js',
  '004-create-auth-sessions.js',
  '005-create-members.js',
  '006-create-guests.js',
  '007-create-membership-plans.js',
  '008-create-daily-passes.js',
  '009-create-promotions.js',
  '010-create-membership-settings.js',
  '011-create-trainers.js',
  '012-create-gym-member-attendances.js',
  '013-create-staff-work-attendance.js',
  '014-create-gym-classes.js',
  '015-create-subscriptions.js',
  '016-create-payments.js',
  '017-create-class-bookings.js',
  '018-create-class-attendance.js',
  '019-create-equipment.js',
  '020-create-expense-categories.js',
  '021-create-expenses.js',
  '022-create-staff-reports.js',
  '023-create-notifications.js',
  '024-create-notification-recipients.js'
];

test('Sequelize CLI uses the canonical migration directory', () => {
  const sequelizerc = require(path.join(backendDirectory, '.sequelizerc'));
  assert.equal(sequelizerc['migrations-path'], migrationDir);
});

test('canonical baseline contains exactly the ordered 24 final-table migrations', () => {
  const filenames = fs.readdirSync(migrationDir)
    .filter((filename) => filename.endsWith('.js') && Number.parseInt(filename, 10) <= 24)
    .sort();
  assert.deepEqual(filenames, expectedMigrations);
});

test('first migration rejects existing application tables', async () => {
  const firstMigration = require('../src/database/migrations/001-create-roles');
  await assert.rejects(
    runMigration(firstMigration, ['SequelizeMeta', 'roles']),
    /requires an empty fresh database/
  );
  const freshCalls = await runMigration(firstMigration, ['SequelizeMeta']);
  assert.equal(freshCalls.filter((call) => call.method === 'createTable').length, 1);
});

test('down migrations drop tables in reverse dependency order', async () => {
  const droppedTables = [];
  for (const filename of [...expectedMigrations].reverse()) {
    const migration = require(path.join(migrationDir, filename));
    await migration.down({
      async dropTable(tableName) {
        droppedTables.push(tableName);
      }
    });
  }
  assert.deepEqual(droppedTables, [
    'notification_recipients',
    'notifications',
    'staff_reports',
    'expenses',
    'expense_categories',
    'equipment',
    'class_attendance',
    'class_bookings',
    'payments',
    'subscriptions',
    'gym_classes',
    'staff_work_attendance',
    'gym_member_attendances',
    'trainers',
    'membership_settings',
    'promotions',
    'daily_passes',
    'membership_plans',
    'guests',
    'members',
    'auth_sessions',
    'staff',
    'users',
    'roles'
  ]);
});

test('obsolete migration directories are absent from the working tree', () => {
  assert.equal(fs.existsSync(path.join(backendDirectory, 'src/database/fresh-migration-proposal')), false);
  assert.equal(fs.existsSync(path.join(backendDirectory, 'src/database/source-migrations')), false);
});
