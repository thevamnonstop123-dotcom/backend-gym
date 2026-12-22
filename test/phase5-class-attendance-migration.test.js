'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const migration = require('../src/database/migrations/20261209000000-reconcile-class-attendance');
test('class attendance reconciliation retains existing guest IDs and supports Project11 guest fields', async () => {
 const calls = []; const qi = { addColumn: async (...a) => calls.push(['addColumn',...a]), removeConstraint: async (...a) => calls.push(['removeConstraint',...a]), addConstraint: async (...a) => calls.push(['addConstraint',...a]) };
 const S = { STRING: n => `STRING(${n})`, literal: x => x };
 await migration.up(qi,S);
 assert.deepEqual(calls.filter(c=>c[0]==='addColumn').map(c=>c[2]),['guest_name','guest_phone']);
 const check = calls.find(c=>c[0]==='addConstraint')[2];
 assert.match(check.where, /guest_id/); assert.match(check.where, /guest_name/); assert.match(check.where, /guest_phone/);
 await assert.rejects(() => migration.down(), /data-preserving/);
});
