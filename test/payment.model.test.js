'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const { Payment } = require('../src/models');

test('Payment model maps the complete payments table using database column names', () => {
  const expectedColumns = [
    'payment_id',
    'receipt_no',
    'payment_type',
    'member_id',
    'guest_id',
    'subscription_id',
    'daily_pass_id',
    'item_name_snapshot',
    'base_amount_snapshot',
    'promo_code_snapshot',
    'discount_amount_snapshot',
    'paid_amount_snapshot',
    'payment_method',
    'amount',
    'reference_id',
    'stripe_invoice_id',
    'stripe_payment_intent_id',
    'receipt_printed',
    'paid_at',
    'status',
    'created_by_user_id',
    'created_by_name',
    'created_by_role',
    'created_at',
    'remaining_amount',
    'payment_proof_url',
    'settled_from_payment_id',
    'settled_from_receipt_no',
    'mobile_provider',
    'pending_registration_data',
  ];

  assert.deepEqual(Object.keys(Payment.rawAttributes), expectedColumns);
  assert.equal(Payment.rawAttributes.item_name_snapshot.type.options.length, 255);
  assert.equal(Payment.rawAttributes.reference_id.type.options.length, 120);
  assert.deepEqual(Payment.rawAttributes.payment_type.values, [
    'membership',
    'registration',
    'daily',
    'class',
  ]);
  assert.deepEqual(Payment.rawAttributes.status.values, [
    'pending',
    'partial',
    'paid',
    'failed',
    'refunded',
  ]);
});
