'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'offline', TEST_DB_NAME: 'offline_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'offline', DB_PASSWORD: '' });
const migration = require('../src/database/fresh-migration-proposal/052-20261220032446-drop-currency-from-plans-passes-payments');
test('teammate-first schema removes currency without restoring it', async () => {
 const calls = [];
 const queryInterface = {
   sequelize: { transaction: async () => ({ commit: async () => {}, rollback: async () => {} }) },
   describeTable: async () => ({ currency: {} }),
   removeColumn: async (...args) => calls.push(['removeColumn', ...args]),
   addColumn: async (...args) => calls.push(['addColumn', ...args])
 };
 await migration.up(queryInterface, {});
 assert.deepEqual(calls.map(call => call[0]), ['removeColumn', 'removeColumn', 'removeColumn']);
 const { Payment } = require('../src/models');
 assert.equal(Payment.rawAttributes.currency, undefined);
});
