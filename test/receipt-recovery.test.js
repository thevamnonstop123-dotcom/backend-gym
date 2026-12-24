'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const models = require('../src/models');
const { getReceiptDetailService } = require('../src/services/receipt.service');
test('receipt lookup preserves BIGINT identifiers and original wire fields', async t => {
  const oldFind = models.Payment.findOne, oldAll = models.Payment.findAll;
  t.after(() => { models.Payment.findOne = oldFind; models.Payment.findAll = oldAll; });
  const id = '9007199254740993';
  models.Payment.findOne = async options => { assert.equal(options.where.payment_id, id); return { payment_id: id, receipt_no: 'RCP-1', member: { member_id: '2', full_name: 'Name' } }; };
  models.Payment.findAll = async options => { assert.equal(options.where.settled_from_payment_id, id); return []; };
  const result = await getReceiptDetailService(id);
  assert.equal(result.receipt.payment_id, id); assert.equal(result.receipt.receipt_no, 'RCP-1'); assert.equal(result.member.full_name, 'Name');
});
