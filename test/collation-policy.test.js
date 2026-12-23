'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Sequelize = require('sequelize');
const { checkCollationSchema } = require('../src/scripts/check-db-connection');
const migrationDir = path.join(__dirname, '../src/database/migrations');
const tables = ['roles','users','staff','auth_sessions','members','guests','membership_plans','daily_passes','promotions','membership_settings','trainers','gym_member_attendances','staff_work_attendance','gym_classes','subscriptions','payments','class_bookings','class_attendance','equipment','expense_categories','expenses','staff_reports','notifications','notification_recipients'];
const goodColumns = [
  { tableName: 'users', name: 'email', charset: 'utf8mb4', collation: 'utf8mb4_general_ci' },
  { tableName: 'auth_sessions', name: 'token_hash', charset: 'ascii', collation: 'ascii_bin' },
  { tableName: 'auth_sessions', name: 'token_family', charset: 'ascii', collation: 'ascii_bin' }
];
function qiWith(defaultCollation = 'utf8mb4_general_ci') {
  const calls = [];
  const target = { calls, showAllTables: async () => [], sequelize: { query: async () => [{ charset: 'utf8mb4', collation: defaultCollation }] } };
  return new Proxy(target, { get(t, key) { return key in t ? t[key] : async (...args) => calls.push({ method: key, args }); } });
}
function fakeDatabase({ schema = [{ charset:'utf8mb4', collation:'utf8mb4_general_ci' }], tableRows = tables.map(name => ({ name, collation:'utf8mb4_general_ci' })), columns = goodColumns } = {}) {
  const data = [schema, tableRows, columns];
  return { query: async () => data.shift() };
}
test('all 24 migrations specify the approved table collation and retain binary tokens', async () => {
  const files=fs.readdirSync(migrationDir).filter(f=>f.endsWith('.js') && Number.parseInt(f,10) <= 24).sort();
  assert.equal(files.length,24);
  for(const f of files) {
    const qi=qiWith(); await require(path.join(migrationDir,f)).up(qi,Sequelize);
    const create=qi.calls.find(x=>x.method==='createTable'); assert.ok(create,f);
    assert.equal(create.args[2]?.charset,'utf8mb4',f);
    assert.equal(create.args[2]?.collate,'utf8mb4_general_ci',f);
    if(f.startsWith('004-')) { assert.match(create.args[1].token_hash.type,/CHARACTER SET ascii COLLATE ascii_bin/); assert.match(create.args[1].token_family.type,/CHARACTER SET ascii COLLATE ascii_bin/); }
  }
});
test('fresh-install preflight rejects a database with an incompatible default before creating tables', async () => {
  const qi=qiWith('utf8mb4_0900_ai_ci');
  await assert.rejects(require('../src/database/migrations/001-create-roles').up(qi,Sequelize),/utf8mb4_general_ci/);
  assert.equal(qi.calls.filter(x=>x.method==='createTable').length,0);
});
test('database collation check fails on table, character column and binary token mismatches', async () => {
  const badTable=tables.map(name=>({ name,collation:name==='payments'?'utf8mb4_0900_ai_ci':'utf8mb4_general_ci' }));
  await assert.rejects(checkCollationSchema(fakeDatabase({tableRows:badTable}),'test'),/payments/);
  await assert.rejects(checkCollationSchema(fakeDatabase({columns:[...goodColumns,{tableName:'payments',name:'reference_id',charset:'utf8mb4',collation:'utf8mb4_0900_ai_ci'}]}),'test'),/reference_id/);
  await assert.rejects(checkCollationSchema(fakeDatabase({columns:goodColumns.map(x=>x.name==='token_hash'?{...x,charset:'utf8mb4',collation:'utf8mb4_general_ci'}:x)}),'test'),/token_hash/);
});
