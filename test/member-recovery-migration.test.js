'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { runMigration, tableDefinition, typeInfo } = require('./migration-test-utils');
const migration = require('../src/database/migrations/005-create-members');

test('member creation migration contains Baka profile history and credit fields', async () => {
  const calls = await runMigration(migration);
  const table = tableDefinition(calls, 'members');
  assert.equal(typeInfo(table.image).key, 'TEXT');
  assert.deepEqual(typeInfo(table.image).args, ['long']);
  assert.equal(typeInfo(table.previous_names).key, 'JSON');
  assert.equal(typeInfo(table.previous_phones).key, 'JSON');
  assert.equal(typeInfo(table.updated_by).key, 'STRING');
  assert.deepEqual(typeInfo(table.updated_by).args, [50]);
  assert.equal(table.email.unique, true);
});
