'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const migration = require('../src/database/migrations/20261222000001-reconcile-baka-members');
test('member reconciliation adds profile history without recreating existing constraints', async () => {
  const calls = [];
  const queryInterface = { addColumn: async (...args) => calls.push(['add', ...args]), changeColumn: async (...args) => calls.push(['change', ...args]) };
  const S = { TEXT: size => `TEXT(${size})`, JSON: 'JSON', STRING: size => `STRING(${size})`, ENUM: (...values) => values };
  await migration.up(queryInterface, S);
  assert.deepEqual(calls.filter(c => c[0] === 'add').map(c => c[2]), ['previous_names', 'previous_phones', 'updated_by']);
  assert.ok(!calls.some(c => c[2] === 'status'));
  assert.equal(calls.find(c => c[2] === 'updated_by')[3].type, 'STRING(50)');
  assert.ok(!calls.some(c => c[2] === 'email'));
  await assert.rejects(() => migration.down(), /data-preserving/);
});
