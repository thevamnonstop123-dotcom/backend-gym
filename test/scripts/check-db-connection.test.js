'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { checkCollationSchema } = require('../../src/scripts/check-db-connection');
const tableNames = ['roles','users','staff','auth_sessions','members','guests','membership_plans','daily_passes','promotions','membership_settings','trainers','gym_member_attendances','staff_work_attendance','gym_classes','subscriptions','payments','class_bookings','class_attendance','equipment','expense_categories','expenses','staff_reports','notifications','notification_recipients'];
function fakeDatabase({schema = [{charset:'utf8mb4',collation:'utf8mb4_general_ci'}], tables = tableNames.map(name=>({name,collation:'utf8mb4_general_ci'})), columns = [{tableName:'auth_sessions',name:'token_family',charset:'ascii',collation:'ascii_bin'},{tableName:'auth_sessions',name:'token_hash',charset:'ascii',collation:'ascii_bin'},{tableName:'members',name:'email',charset:'utf8mb4',collation:'utf8mb4_general_ci'}]} = {}) {
  const responses = [schema,tables,columns];
  return { query: async () => responses.shift() };
}
test('database check confirms all table defaults and character columns with binary token exceptions', async () => {
  await assert.doesNotReject(checkCollationSchema(fakeDatabase(),'otm_gym_dev'));
});
test('database check fails on database defaults and missing tables or token columns', async () => {
  await assert.rejects(checkCollationSchema(fakeDatabase({schema:[{charset:'utf8mb4',collation:'utf8mb4_0900_ai_ci'}]}),'otm_gym_dev'),/database uses/);
  await assert.rejects(checkCollationSchema(fakeDatabase({tables:[]}),'otm_gym_dev'),/table roles is missing/);
  await assert.rejects(checkCollationSchema(fakeDatabase({columns:[]}),'otm_gym_dev'),/token column token_hash is missing/);
});
test('database check propagates metadata query failures', async () => {
  await assert.rejects(checkCollationSchema({query:async()=>{throw new Error('metadata unavailable')}},'otm_gym_dev'),/metadata unavailable/);
});
