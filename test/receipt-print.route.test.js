'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const express = require('express');
const { randomBytes, randomUUID } = require('node:crypto');
Object.assign(process.env, { NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '3306', DB_NAME: 'route_dev', TEST_DB_NAME: 'route_test', DB_USER: 'route_user', DB_PASSWORD: '', JWT_SECRET: randomBytes(32).toString('hex'), JWT_ISSUER: 'route-test', JWT_AUDIENCE: 'route-client' });
const { createAccessToken } = require('../src/utils/token');
const { getAuthConfig } = require('../src/config/env');
const errorHandler = require('../src/middleware/error/error-handler');
const models = require('../src/models');
const receiptRoutes = require('../src/routes/receipt.routes');

test('POST /api/receipts/:identifier/print persists print status and count', async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    findOne: models.Payment.findOne,
    user: models.User.findByPk,
    session: models.AuthSession.findOne,
  };
  const payment = {
    payment_id: 3,
    receipt_no: 'PAS-2026-0003',
    receipt_printed: 0,
    print_count: 0,
    async update(values) {
      Object.assign(this, values);
    },
    toJSON() {
      return {
        payment_id: this.payment_id,
        receipt_no: this.receipt_no,
        receipt_printed: this.receipt_printed,
        print_count: this.print_count,
      };
    },
  };
  models.sequelize.transaction = async () => ({
    LOCK: { UPDATE: 'UPDATE' },
    async commit() {},
    async rollback() {},
  });
  models.Payment.findOne = async () => payment;
  const family = randomUUID();
  models.User.findByPk = async () => ({ userId: 1, email: 'admin@example.test', status: 'Active', authVersion: 0, role: { roleId: 1, name: 'Admin' }, staff: null });
  models.AuthSession.findOne = async () => ({ sessionId: 1, userId: 1, tokenFamily: family, revokedAt: null, expiresAt: new Date(Date.now() + 60000) });
  const token = createAccessToken({ userId: 1, authVersion: 0, tokenFamily: family }, getAuthConfig());

  const app = express();
  app.use('/api/receipts', receiptRoutes);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');

  try {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });

    const result = await new Promise((resolve, reject) => {
      const request = http.request(
        {
          host: '127.0.0.1',
          port: server.address().port,
          method: 'POST',
          path: '/api/receipts/PAS-2026-0003/print',
          headers: { authorization: `Bearer ${token}` },
        },
        (response) => {
          let body = '';
          response.on('data', (chunk) => { body += chunk; });
          response.on('end', () => {
            try { resolve({ status: response.statusCode, body: JSON.parse(body) }); }
            catch (error) { reject(error); }
          });
        }
      );
      request.on('error', reject);
      request.end();
    });

    assert.equal(result.status, 200);
    assert.equal(payment.receipt_printed, 1);
    assert.equal(payment.print_count, 1);
    assert.equal(result.body.payment.receipt_printed, 1);
    assert.equal(result.body.payment.print_count, 1);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    models.sequelize.transaction = originals.transaction;
    models.Payment.findOne = originals.findOne;
    models.User.findByPk = originals.user;
    models.AuthSession.findOne = originals.session;
  }
});
