'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const express = require('express');
const models = require('../src/models');
const receiptRoutes = require('../src/routes/receipt.routes');

test('POST /api/receipts/:identifier/print persists print status and count', async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    findOne: models.Payment.findOne,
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

  const app = express();
  app.use('/api/receipts', receiptRoutes);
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
    assert.equal(payment.print_count, 1);
    assert.equal(result.body.payment.receipt_printed, 1);
    assert.equal(result.body.payment.print_count, 1);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    models.sequelize.transaction = originals.transaction;
    models.Payment.findOne = originals.findOne;
  }
});
