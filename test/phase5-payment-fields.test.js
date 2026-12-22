'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const migration = require('../src/database/migrations/20261223000003-reconcile-payment-fields');
test('payment reconciliation adds Baka fields without assigning legacy balances', async () => {
 const calls = []; const q = { addColumn: async (...a) => calls.push(['add',...a]), changeColumn: async (...a) => calls.push(['change',...a]) };
 const S = { STRING: n => `STRING(${n})`, TEXT: n => `TEXT(${n})`, BIGINT: { UNSIGNED: 'BIGINT UNSIGNED' }, ENUM: (...x) => x };
 await migration.up(q,S);
 assert.deepEqual(calls.filter(c=>c[0]==='add').map(c=>c[2]), ['stripe_invoice_id','stripe_payment_intent_id','payment_proof_url','settled_from_payment_id','settled_from_receipt_no','mobile_provider']);
 assert.ok(!calls.some(c=>c[2]==='remaining_amount'));
 assert.deepEqual(calls.find(c=>c[2]==='payment_type')[3].type, ['membership','registration','daily','class']);
 await assert.rejects(()=>migration.down(),/data-preserving/);
});
