'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const models = require('../src/models');
const { createPaymentRecord } = require('../src/services/payment.service');

test('new payments use MMK, validate currency and set paid_at for paid records', async () => {
  const original = models.Payment.create;
  const tx = { LOCK: { UPDATE: 'UPDATE' } };
  let saved;
  models.Payment.create = async values => { saved = values; return values; };
  try {
    await createPaymentRecord({ receipt_no: 'TEST-1', amount: '10.00', status: 'paid' }, tx);
    assert.equal(saved.currency, 'MMK');
    assert.ok(saved.paid_at instanceof Date && !Number.isNaN(saved.paid_at.getTime()));
    await assert.rejects(createPaymentRecord({ receipt_no: 'TEST-2', amount: '10.00', currency: 'USD' }, tx), { statusCode: 400 });
    await assert.rejects(createPaymentRecord({ receipt_no: 'TEST-3', amount: '10.00', status: 'paid', paid_at: null }, tx), { statusCode: 400 });
    await createPaymentRecord({ receipt_no: 'TEST-4', amount: '0.29', base_amount_snapshot: '0.30', discount_amount_snapshot: '0.01' }, tx);
    assert.equal(saved.amount, 0.29);
    assert.equal(saved.remaining_amount, 0);
    await assert.rejects(createPaymentRecord({ receipt_no: 'TEST-5', amount: '0.001' }, tx), { statusCode: 400 });
  } finally { models.Payment.create = original; }
});
