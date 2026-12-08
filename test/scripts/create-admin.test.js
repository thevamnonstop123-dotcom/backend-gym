'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createInitialAdmin } = require('../../src/scripts/create-admin');

test('the trusted CLI can create another Admin account', async () => {
  const calls = [];
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  const models = {
    sequelize: { transaction: async (callback) => callback(transaction) },
    Role: {
      async findOne(options) { calls.push(['rolePreflight', options]); return { roleId: 1, name: 'Admin' }; },
      async findByPk(roleId, options) { calls.push(['role', { roleId, options }]); return { roleId, name: 'Admin' }; }
    },
    User: {
      async findAll(options) { calls.push(['admins', options]); return []; },
      async create(values, options) { calls.push(['user', { values, options }]); return values; }
    }
  };

  await createInitialAdmin(models, 'second-admin@example.test', 'password8');

  assert.deepEqual(calls.map(([name]) => name), ['rolePreflight', 'admins', 'role', 'user']);
  assert.equal(calls[1][1].lock, 'UPDATE');
  assert.equal(calls[2][1].options.lock, 'UPDATE');
  assert.equal(calls[3][1].values.roleId, 1);
});
