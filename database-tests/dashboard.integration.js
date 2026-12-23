'use strict';
// Run only with the explicitly provisioned disposable target and Unix socket.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { QueryTypes } = require('sequelize');
const test = require('node:test');
const db = require('../src/models');
const { getDatabaseConfig, getAuthConfig } = require('../src/config/env');
const { createAccessToken } = require('../src/utils/token');
const dashboard = require('../src/services/dashboard.service');
const app = require('../src/app');
const target = 'otm_dashboard_d31_20261223_test';
const config = getDatabaseConfig('test');
if (process.env.NODE_ENV !== 'test' || process.env.TEST_DB_NAME !== target || config.database !== target || config.database === getDatabaseConfig('development').database || config.dialectOptions?.socketPath !== '/var/run/mysqld/mysqld.sock' || !['127.0.0.1', 'localhost', '::1'].includes(config.host)) throw Error('Unsafe dashboard database test target');
const query = (sql, replacements = {}) => db.sequelize.query(sql, { replacements, type: QueryTypes.SELECT });
const exec = (sql, replacements = {}) => db.sequelize.query(sql, { replacements });
const now = new Date();
const startOfYangonDay = new Date(`${require('../src/utils/dateTime').toMyanmarDateOnly(now)}T00:00:00+06:30`);
const day = 86400000;
const users = {};
let server;

test.before(async () => {
  const [identity] = await query('SELECT DATABASE() AS db, CURRENT_USER() AS account');
  assert.equal(identity.db, target);
  assert.equal(identity.account, 'otm_gym@localhost');
  const relevant = ['roles', 'users', 'auth_sessions', 'staff', 'trainers', 'members', 'membership_plans', 'subscriptions', 'gym_member_attendances', 'gym_classes', 'class_bookings', 'payments'];
  for (const table of relevant) {
    const [row] = await query(`SELECT COUNT(*) AS n FROM \`${table}\``);
    assert.equal(Number(row.n), 0, `refusing nonempty fixture table ${table}`);
  }
  const roleNames = ['Admin', 'Receptionist', 'Accountant', 'Trainer'];
  for (let i = 0; i < roleNames.length; i++) await exec('INSERT INTO roles (role_id,name) VALUES (:id,:name)', { id: i + 1, name: roleNames[i] });
  for (const [i, role] of ['Admin', 'Receptionist', 'Accountant', 'Trainer', 'Trainer', 'Trainer'].entries()) {
    const id = i + 1, family = randomUUID();
    await exec('INSERT INTO users (user_id,role_id,email,password_hash) VALUES (:id,:role,:email,:hash)', { id, role: roleNames.indexOf(role) + 1, email: `d31-${id}@example.test`, hash: 'fixture' });
    await exec('INSERT INTO auth_sessions (user_id,token_hash,token_family,expires_at) VALUES (:id,:hash,:family,:expires)', { id, hash: String(id).padStart(64, '0'), family, expires: new Date(Date.now() + 3600000) });
    users[id] = createAccessToken({ userId: id, authVersion: 0, tokenFamily: family }, getAuthConfig());
  }
  for (const id of [4, 5]) {
    await exec('INSERT INTO staff (staff_id,user_id,full_name) VALUES (:id,:id,:name)', { id, name: `Trainer ${id}` });
    await exec('INSERT INTO trainers (trainer_id,staff_id) VALUES (:id,:id)', { id });
  }
  await exec("INSERT INTO membership_plans (plan_id,name,duration_months,price) VALUES (1,'Fixture',1,100000)");
  for (let id=1; id<=16; id++) await exec('INSERT INTO members (member_id,member_code,full_name,phone,status) VALUES (:id,:code,:name,:phone,:status)', { id, code: `T${id}`, name: `Member ${id}`, phone: `555${id}`, status: id === 16 ? 'inactive' : 'active' });
  for (let id=1; id<=12; id++) await exec("INSERT INTO subscriptions (member_id,plan_id,plan_name_snapshot,start_date,end_date,status) VALUES (:id,1,'Fixture',:start,:end,'active')", {id, start:new Date(now.getTime()-day), end:new Date(startOfYangonDay.getTime()+7*day+3600000)});
  await exec("INSERT INTO subscriptions (member_id,plan_id,start_date,end_date,status) VALUES (1,1,:start,:end,'active'),(13,1,:start,:past,'active'),(14,1,:future,:end,'active'),(15,1,:start,:end,'cancel'),(15,1,:start,:end,'switched'),(16,1,:start,:end,'active')", {start:new Date(now.getTime()-day), end:new Date(now.getTime()+2*day), past:new Date(now.getTime()-1000), future:new Date(now.getTime()+day)});
  await exec('INSERT INTO gym_member_attendances (member_id,checked_in_by,check_in_at) VALUES (1,1,:now),(1,1,:now),(2,1,:now)', {now});
  for (const [id,name,trainer,delta,status] of [[1,'Alpha',4,day,'scheduled'],[2,'Beta',4,day,'scheduled'],[3,'Gamma',5,day,'scheduled'],[4,'Delta',5,day,'scheduled'],[5,'Past',4,-day,'scheduled'],[6,'Cancelled',4,day,'cancelled']]) {
    await exec('INSERT INTO gym_classes (class_id,trainer_id,created_by,name,starts_at,ends_at,status) VALUES (:id,:trainer,1,:name,:starts,:ends,:status)', {id,trainer,name,starts:new Date(now.getTime()+delta),ends:new Date(now.getTime()+delta+3600000),status});
  }
  for (const [classId,members] of [[1,[1,2,3]],[2,[1,2]],[3,[1,2]],[4,[1]],[5,[1]],[6,[1]]]) for (const memberId of members) await exec("INSERT INTO class_bookings (class_id,member_id,booked_by,status) VALUES (:classId,:memberId,1,'booked')", {classId,memberId});
  await exec("INSERT INTO class_bookings (class_id,member_id,booked_by,status) VALUES (1,4,1,'cancelled')");
  server=app.listen(0,'127.0.0.1'); await new Promise(resolve=>server.once('listening',resolve));
});
test.after(async()=>{if(server) await new Promise(resolve=>server.close(resolve));await db.sequelize.close()});

test('database aggregates honor eligibility, boundaries, ordering, distinct counts and ranking', async()=>{
  const result=await dashboard.getDashboard({userId:1,role:{name:'Admin'}},now);
  assert.deepEqual(result.members,{registered:16,active:12});
  assert.equal(result.attendance.currentlyCheckedIn,2);
  assert.equal(result.subscriptions.expiringMembers,12);
  assert.equal(result.subscriptions.followUps.length,10);
  assert.equal(result.subscriptions.hasMore,true);
  assert.equal(result.subscriptions.followUps[0].memberId,'1');
  assert.deepEqual(result.classes,{scheduled:4,activeBookings:8,popular:[{classId:'1',name:'Alpha',bookings:3},{classId:'2',name:'Beta',bookings:2},{classId:'3',name:'Gamma',bookings:2}],otherBookings:1});
  assert.equal(result.finance.status,'unavailable');
});

test('authenticated HTTP dashboard preserves section and trainer isolation',async()=>{
  const get=async id=>{const response=await fetch(`http://127.0.0.1:${server.address().port}/api/dashboard?trainerId=5`,{headers:{authorization:`Bearer ${users[id]}`}});assert.equal(response.status,200);return (await response.json()).data};
  const admin=await get(1), reception=await get(2), accountant=await get(3), trainer=await get(4), other=await get(5), unlinked=await get(6);
  assert.deepEqual(admin.members,{registered:16,active:12}); assert.equal(admin.finance.status,'unavailable');
  assert.equal(reception.finance,undefined);assert.equal(reception.attendance.currentlyCheckedIn,2);
  assert.equal(accountant.members,undefined);assert.equal(accountant.finance.status,'unavailable');
  assert.equal(trainer.members,undefined);assert.equal(trainer.classes.activeBookings,5);
  assert.equal(other.classes.activeBookings,3);assert.deepEqual(unlinked.classes,{activeBookings:0,popular:[],otherBookings:0});
  const unauthenticated=await fetch(`http://127.0.0.1:${server.address().port}/api/dashboard`);assert.equal(unauthenticated.status,401);
});
