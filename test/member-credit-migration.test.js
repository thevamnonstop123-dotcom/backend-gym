'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const migration = require('../src/database/migrations/20261220033006-add-credit-balance-to-members');
test('Baka credit migration adds its decimal column only when absent', async () => {
  const calls = []; const tx = { async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); } };
  const qi = { sequelize: { async transaction() { return tx; } }, async describeTable() { return {}; }, async addColumn(...args) { calls.push(args); } };
  await migration.up(qi, { DECIMAL: (a, b) => `DECIMAL(${a},${b})` });
  assert.equal(calls[0][0], 'members'); assert.equal(calls[0][1], 'credit_balance'); assert.equal(calls[0][2].type, 'DECIMAL(12,2)'); assert.equal(calls[0][2].defaultValue, 0); assert.equal(calls[0][3].transaction, tx); assert.equal(calls[1], 'commit');
});
