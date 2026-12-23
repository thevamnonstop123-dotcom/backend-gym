'use strict';
// Explicitly run only against the previously provisioned disposable Dashboard test database.
const test=require('node:test');const assert=require('node:assert/strict');const {randomUUID,randomBytes}=require('node:crypto');const {QueryTypes}=require('sequelize');
const {getDatabaseConfig,getAuthConfig}=require('../src/config/env');const db=require('../src/models');const service=require('../src/services/notification.service');const app=require('../src/app');const {createAccessToken}=require('../src/utils/token');
const target='otm_dashboard_d31_20261223_test';const cfg=getDatabaseConfig('test');
if(process.env.NODE_ENV!=='test'||process.env.TEST_DB_NAME!==target||cfg.database!==target||cfg.database===getDatabaseConfig('development').database||cfg.dialectOptions?.socketPath!=='/var/run/mysqld/mysqld.sock'||!['localhost','127.0.0.1','::1'].includes(cfg.host))throw Error('Unsafe notification test target');
let server;const tokens={};
test.before(async()=>{
 const [identity]=await db.sequelize.query('SELECT DATABASE() AS db,CURRENT_USER() AS account',{type:QueryTypes.SELECT});assert.deepEqual(identity,{db:target,account:'otm_gym@localhost'});
 const roles=await db.sequelize.query('SELECT u.user_id AS id,r.name FROM users u JOIN roles r ON r.role_id=u.role_id WHERE u.user_id IN (1,2,3,4,5)',{type:QueryTypes.SELECT});assert.equal(roles.length,5);
 for(const row of roles){const family=randomUUID();await db.AuthSession.create({userId:row.id,tokenHash:randomBytes(32).toString('hex'),tokenFamily:family,expiresAt:new Date(Date.now()+3600000)});tokens[row.id]=createAccessToken({userId:row.id,authVersion:0,tokenFamily:family},getAuthConfig());}
 server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
});
test.after(async()=>{if(server)await new Promise(resolve=>server.close(resolve));await db.sequelize.close()});
const request=async(id,path,method='GET',body)=>{const response=await fetch(`http://127.0.0.1:${server.address().port}/api/notifications${path}`,{method,headers:{authorization:`Bearer ${tokens[id]}`,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,body:response.status===204?null:await response.json()}};

test('authenticated roles, trainer ownership, individual read state and announcement archival',async()=>{
 const suffix=randomUUID();const title=`Fixture ${suffix}`;
 await db.sequelize.transaction(tx=>service.bookingEvent({bookingId:900001,classId:1,memberId:1,action:'created'},tx));
 const trainer=await request(4,'');const other=await request(5,'');assert.equal(trainer.status,200);assert.ok(trainer.body.data.some(x=>x.type==='booking_created'&&String(x.relatedClassId)==='1'));assert.ok(!other.body.data.some(x=>x.type==='booking_created'&&String(x.relatedClassId)==='1'));
 assert.equal((await request(2,'/announcements','POST',{title,message:'Example',targetRoles:['Receptionist']})).status,403);
 const created=await request(1,'/announcements','POST',{title,message:'Example',targetRoles:['Admin','Receptionist']});assert.equal(created.status,201);const id=created.body.data.id;
 const a=await request(1,''),b=await request(2,'');assert.ok(a.body.data.some(x=>x.id===id&&x.status==='unread'));assert.ok(b.body.data.some(x=>x.id===id&&x.status==='unread'));
 assert.equal((await request(1,`/${id}/read`,'PATCH')).status,204);assert.equal((await request(1,`/${id}/read`,'PATCH')).status,204);
 const after=await request(2,'');assert.ok(after.body.data.some(x=>x.id===id&&x.status==='unread'));
 assert.equal((await request(1,`/announcements/${id}/archive`,'PATCH')).status,204);assert.equal((await request(1,`/announcements/${id}/archive`,'PATCH')).status,204);
 assert.ok(!(await request(2,'')).body.data.some(x=>x.id===id));assert.ok((await request(1,'/announcements')).body.data.some(x=>x.id===id));
 assert.equal((await request(3,`/${id}/read`,'PATCH')).status,404);
});

test('payment notification rolls back with a failed receipt transaction',async()=>{
 const key=`payment:test:${randomUUID()}`;
 await assert.rejects(db.sequelize.transaction(async tx=>{await service.createEvent({category:'payment',type:'payment_received',eventKey:key,title:'Fixture',message:'Fixture',roles:['Admin']},tx);throw new Error('rollback fixture')}),/rollback fixture/);
 const [count]=await db.sequelize.query('SELECT COUNT(*) AS total FROM notifications WHERE event_key=:key',{replacements:{key},type:QueryTypes.SELECT});assert.equal(Number(count.total),0);
});

test('positive partial payment and notification share rollback',async()=>{
 const {createPaymentRecord}=require('../src/services/payment.service');const receipt=`N4-${randomUUID()}`;let key;
 await assert.rejects(db.sequelize.transaction(async tx=>{
   const payment=await createPaymentRecord({receipt_no:receipt,payment_type:'class',base_amount_snapshot:100,amount:40,remaining_amount:60,status:'partial',payment_method:'cash'},tx);
   key=`payment:${payment.payment_id}`;
   const event=await db.Notification.findOne({where:{eventKey:key},transaction:tx});assert.ok(event);
   const audience=await db.NotificationRecipient.count({where:{notificationId:event.notificationId},transaction:tx});assert.equal(audience,3);
   throw Error('rollback payment fixture');
 }),/rollback payment fixture/);
 const [payment]=await db.sequelize.query('SELECT COUNT(*) AS total FROM payments WHERE receipt_no=:receipt',{replacements:{receipt},type:QueryTypes.SELECT});
 const [notification]=await db.sequelize.query('SELECT COUNT(*) AS total FROM notifications WHERE event_key=:key',{replacements:{key},type:QueryTypes.SELECT});assert.equal(Number(payment.total),0);assert.equal(Number(notification.total),0);
});

test('notification failure rolls back booking creation',async()=>{
 const bookings=require('../src/services/class-booking.service');const old=service.bookingEvent;
 const where={classId:1,memberId:12,status:'booked'};const before=await db.ClassBooking.count({where});
 service.bookingEvent=async()=>{throw Error('notification fixture failure')};
 try{await assert.rejects(bookings.createBooking({classId:1,memberId:12},1),/notification fixture failure/)}finally{service.bookingEvent=old}
 assert.equal(await db.ClassBooking.count({where}),before);
});
