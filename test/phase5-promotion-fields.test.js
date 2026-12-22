'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const migration = require('../src/database/migrations/20261223000004-reconcile-promotion-fields');
test('promotion reconciliation preserves records and adds Baka identifier columns', async () => {
 const calls = []; await migration.up({ addColumn: async (...a) => calls.push(a) }, { STRING: n => `STRING(${n})` });
 assert.deepEqual(calls.map(c=>[c[0],c[1],c[2].type,c[2].allowNull]), [['promotions','stripe_coupon_id','STRING(100)',true],['promotions','stripe_promo_code_id','STRING(100)',true]]);
 await assert.rejects(()=>migration.down(),/data-preserving/);
});
