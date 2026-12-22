'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const migration = require('../src/database/migrations/20261223000001-reconcile-subscriptions');
test('subscription reconciliation preserves existing statuses and adds Baka fields', async () => {
 const calls = []; const qi = { addColumn: async (...a) => calls.push(['add',...a]), changeColumn: async (...a) => calls.push(['change',...a]) };
 const S = { STRING: n => `STRING(${n})`, BIGINT: { UNSIGNED: 'BIGINT UNSIGNED' }, DATEONLY: 'DATEONLY', JSON: 'JSON', ENUM: (...values) => values };
 await migration.up(qi,S);
 assert.deepEqual(calls.filter(c=>c[0]==='add').map(c=>c[2]), ['stripe_customer_id','switched_to_subscription_id','last_paid_date','last_receipt_no','renewal_history']);
 const statuses = calls.find(c=>c[0]==='change' && c[2]==='status')[3].type;
 for (const s of ['pending','trialing','active','past_due','canceled','expired','unpaid','inactive','cancel','switched']) assert.ok(statuses.includes(s),s);
 assert.equal(calls.find(c=>c[2]==='switched_to_subscription_id')[3].references.model,'subscriptions');
 await assert.rejects(() => migration.down(), /data-preserving/);
});
