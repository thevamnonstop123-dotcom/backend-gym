'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const { randomBytes } = require('node:crypto');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
Object.assign(process.env, { JWT_SECRET: randomBytes(32).toString('hex'), JWT_ISSUER: 'route-test', JWT_AUDIENCE: 'route-client' });
const express = require('express');
const models = require('../src/models');
const receiptRoutes = require('../src/routes/receipt.routes');
const errorHandler = require('../src/middleware/error/error-handler');
const { createAccessToken } = require('../src/utils/token');
const { getAuthConfig } = require('../src/config/env');

test('POST /api/receipts/:identifier/print persists print status', async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    findOne: models.Payment.findOne,
    userFindByPk: models.User.findByPk,
    sessionFindOne: models.AuthSession.findOne,
  };
  const payment = {
    payment_id: 3,
    receipt_no: 'PAS-2026-0003',
    receipt_printed: 0,
    async update(values) {
      Object.assign(this, values);
    },
    toJSON() {
      return {
        payment_id: this.payment_id,
        receipt_no: this.receipt_no,
        receipt_printed: this.receipt_printed,
      };
    },
  };
  models.sequelize.transaction = async () => ({
    LOCK: { UPDATE: 'UPDATE' },
    async commit() {},
    async rollback() {},
  });
  models.Payment.findOne = async () => payment;
  const tokenFamily = 'a4a6f9b1-4e77-4bb7-9f3f-5e3cc9a8a312';
  models.User.findByPk = async () => ({
    userId: 1,
    status: 'Active',
    authVersion: 0,
    role: { roleId: 1, name: 'Accountant' },
    staff: null,
  });
  models.AuthSession.findOne = async () => ({
    sessionId: 1,
    userId: 1,
    tokenFamily,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
  });
  const token = createAccessToken(
    { userId: 1, authVersion: 0, tokenFamily },
    getAuthConfig()
  );

  const app = express();
  app.use(express.json());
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
          headers: {
            authorization: `Bearer ${token}`,
            connection: 'close',
          },
          agent: false,
        },
        (response) => {
          let body = '';
          response.on('data', (chunk) => { body += chunk; });
          response.on('end', () => resolve({
            status: response.statusCode,
            body: JSON.parse(body),
          }));
        }
      );
      request.on('error', reject);
      request.end();
    });

    assert.equal(result.status, 200);
    assert.equal(payment.receipt_printed, 1);
    assert.equal(result.body.payment.receipt_printed, 1);
  } finally {
    if (typeof server.closeIdleConnections === 'function') {
      server.closeIdleConnections();
    }
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    server.close();
    server.closeAllConnections?.();
    server.unref();
    models.sequelize.transaction = originals.transaction;
    models.Payment.findOne = originals.findOne;
    models.User.findByPk = originals.userFindByPk;
    models.AuthSession.findOne = originals.sessionFindOne;
  }
});
