'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Op } = require('sequelize');
const models = require('../src/models');
const { listDailyPassesService } = require('../src/services/dailyPass.service');
const { getPaymentReport } = require('../src/services/report/report.service');

test('daily-pass search uses the guest database column and exposes unknown currency', async () => {
  const oldUpdate = models.Guest.update;
  const oldFind = models.Payment.findAll;
  let query;
  try {
    models.Guest.update = async () => [0];
    models.Payment.findAll = async (options) => { query = options; return []; };
    await listDailyPassesService({ q: 'Guest' });
    const searches = query.where[Op.or];
    assert.ok(searches.some((condition) => Object.hasOwn(condition, '$guest.full_name$')));
    assert.ok(query.attributes.some((attribute) => Array.isArray(attribute) && attribute[1] === 'currency' && attribute[0].val === 'NULL'));
    assert.ok(query.include[1].attributes.some((attribute) => Array.isArray(attribute) && attribute[1] === 'currency' && attribute[0].val === 'NULL'));
  } finally {
    models.Guest.update = oldUpdate;
    models.Payment.findAll = oldFind;
  }
});

test('payment report maps teammate payment fields to the existing report contract', async () => {
  const dependencies = { Member: {}, Guest: {}, Payment: {
    async findAndCountAll() { return { count: 1, rows: [{ payment_id: '1', receipt_no: 'R-1', payment_type: 'daily', payment_method: 'cash', amount: '10.00', status: 'paid', member: { fullName: 'Guest' } }] }; },
    async findAll(options) { return options.group ? [{ paymentMethod: 'cash', total: '10.00', count: '1' }] : [{ method: 'cash' }]; }
  } };
  const result = await getPaymentReport({ from: '2026-12-01', to: '2026-12-31', status: 'all', page: 1, limit: 10 }, { models: dependencies });
  assert.equal(result.payments[0].receiptNo, 'R-1');
  assert.equal(result.payments[0].paymentType, 'daily');
  assert.equal(result.payments[0].currency, null);
  assert.equal(result.summary.totalAmount, 10);
});

test('isolated database socket is restricted to test configuration', () => {
  const { getDatabaseConfig } = require('../src/config/env');
  const previous = process.env.TEST_DB_SOCKET_PATH;
  const previousDevelopmentSocket = process.env.DB_SOCKET_PATH;
  try {
    delete process.env.DB_SOCKET_PATH;
    process.env.TEST_DB_SOCKET_PATH = '/tmp/isolated-integration/mysql.sock';
    assert.equal(getDatabaseConfig('test').dialectOptions.socketPath, '/tmp/isolated-integration/mysql.sock');
    assert.equal(getDatabaseConfig('development').dialectOptions.socketPath, undefined);
    process.env.TEST_DB_SOCKET_PATH = 'relative.sock';
    assert.throws(() => getDatabaseConfig('test'), /absolute path/);
  } finally {
    if (previous === undefined) delete process.env.TEST_DB_SOCKET_PATH;
    else process.env.TEST_DB_SOCKET_PATH = previous;
    if (previousDevelopmentSocket === undefined) delete process.env.DB_SOCKET_PATH;
    else process.env.DB_SOCKET_PATH = previousDevelopmentSocket;
  }
});
