'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { Op } = require('sequelize');
const models = require('../src/models');
const { markReceiptPrintedService } = require('../src/services/payment.service');

test('marking a receipt printed persists the flag and increments print_count', async () => {
  const originalFindOne = models.Payment.findOne;
  const originalTransaction = models.sequelize.transaction;
  const queries = [];
  const updates = [];
  models.sequelize.transaction = async () => ({
    LOCK: { UPDATE: 'UPDATE' },
    async commit() {},
    async rollback() {},
  });
  const payment = {
    payment_id: '9007199254740993',
    receipt_no: 'RCP-2026-0001',
    receipt_printed: 0,
    print_count: 2,
    async update(values) {
      updates.push(values);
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
  models.Payment.findOne = async (options) => {
    queries.push(options);
    return payment;
  };

  try {
    const result = await markReceiptPrintedService('RCP-2026-0001');
    const secondResult = await markReceiptPrintedService('9007199254740993');
    assert.deepEqual(updates, [
      { receipt_printed: 1, print_count: 3 },
      { receipt_printed: 1, print_count: 4 },
    ]);
    assert.equal(result.receipt_printed, 1);
    assert.equal(result.print_count, 3);
    assert.equal(secondResult.print_count, 4);
    assert.deepEqual(queries[0].where[Op.or], [
      { payment_id: -1 },
      { receipt_no: 'RCP-2026-0001' },
    ]);
    assert.deepEqual(queries[1].where[Op.or], [
      { payment_id: '9007199254740993' },
      { receipt_no: '9007199254740993' },
    ]);
  } finally {
    models.Payment.findOne = originalFindOne;
    models.sequelize.transaction = originalTransaction;
  }
});
