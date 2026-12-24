'use strict';
const { randomBytes } = require('node:crypto');
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
Object.assign(process.env, {
  NODE_ENV: 'test',
  DB_NAME: 'offline',
  TEST_DB_NAME: 'offline_test',
  DB_HOST: '127.0.0.1',
  DB_PORT: '3306',
  DB_USER: 'offline',
  DB_PASSWORD: '',
  JWT_SECRET: randomBytes(32).toString('hex'),
  JWT_ISSUER: 'test',
  JWT_AUDIENCE: 'test'
});const models=require('../src/models'),{createAccessToken}=require('../src/utils/token'),{getAuthConfig}=require('../src/config/env');
const app=require('../src/app');const family='c4d5f81d-04eb-43f9-b756-0e82119077ea';
function request(server,method,path,token,body){return new Promise((resolve,reject)=>{const data=body===undefined?null:JSON.stringify(body);const req=http.request({host:'127.0.0.1',port:server.address().port,path,method,headers:{...(token?{authorization:`Bearer ${token}`} : {}),...(data?{'content-type':'application/json','content-length':Buffer.byteLength(data)}:{})}},res=>{let raw='';res.on('data',x=>raw+=x);res.on('end',()=>resolve({status:res.statusCode,body:raw?JSON.parse(raw):null}));});req.on('error',reject);req.end(data);});}
test('trainer routes enforce role matrix, ownership and response contracts',async t=>{
 let role='Admin',lastOptions;const old={user:models.User.findByPk,session:models.AuthSession.findOne,list:models.Trainer.findAndCountAll,one:models.Trainer.findOne,staff:models.Staff.findByPk,create:models.Trainer.create,byPk:models.Trainer.findByPk,transaction:models.sequelize.transaction};
 models.User.findByPk=async()=>({userId:41,email:'qa@example.test',status:'Active',authVersion:0,role:{roleId:1,name:role},staff:null});
 models.AuthSession.findOne=async()=>({sessionId:1,userId:41,tokenFamily:family,revokedAt:null,expiresAt:new Date(Date.now()+60000)});
 const row={trainerId:1,staffId:5,status:'Active',sessionRate:'1000.00',staff:{fullName:'Test Staff',phone:null,contactEmail:null}};
 models.Trainer.findAndCountAll=async o=>(lastOptions=o,{rows:[row],count:1});models.Trainer.findOne=async o=>(lastOptions=o,null);
 const server=await new Promise((resolve,reject)=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));s.on('error',reject)});
 t.after(async()=>{await new Promise(r=>server.close(r));models.User.findByPk=old.user;models.AuthSession.findOne=old.session;models.Trainer.findAndCountAll=old.list;models.Trainer.findOne=old.one;models.Staff.findByPk=old.staff;models.Trainer.create=old.create;models.Trainer.findByPk=old.byPk;models.sequelize.transaction=old.transaction;await models.sequelize.close();});
 const token=createAccessToken({userId:41,authVersion:0,tokenFamily:family},getAuthConfig());
 assert.equal((await request(server,'GET','/api/trainers')).status,401);
 for(role of ['Admin','Receptionist','Trainer']) {const r=await request(server,'GET','/api/trainers?page=1&limit=8',token);assert.equal(r.status,200);assert.equal(r.body.data.trainers[0].fullName,'Test Staff');if(role==='Trainer')assert.equal(lastOptions.include[0].where.userId,41);}
 role='Accountant';assert.equal((await request(server,'GET','/api/trainers',token)).status,403);
 for(role of ['Receptionist','Trainer','Accountant']) for(const method of ['POST','PUT','DELETE']) assert.equal((await request(server,method,method==='POST'?'/api/trainers':'/api/trainers/1',token,{})).status,403, `${role} ${method}`);
 role='Trainer';assert.equal((await request(server,'GET','/api/trainers/2',token)).status,404);assert.equal(lastOptions.include[0].where.userId,41);
 role='Admin';assert.equal((await request(server,'POST','/api/trainers',token,{fullName:'Bad'})).status,400);
 models.sequelize.transaction=async fn=>fn({LOCK:{UPDATE:'UPDATE'}});models.Staff.findByPk=async()=>({staffId:5});
 models.Trainer.create=async()=>{throw Object.assign(new Error('duplicate'),{name:'SequelizeUniqueConstraintError'});};
 let r=await request(server,'POST','/api/trainers',token,{staffId:5,sessionRate:100,status:'Active'});assert.equal(r.status,409);assert.equal(r.body.error.code,'TRAINER_STAFF_CONFLICT');
 models.Trainer.findByPk=async()=>({destroy:async()=>{throw Object.assign(new Error('foreign key'),{name:'SequelizeForeignKeyConstraintError'});}});
 r=await request(server,'DELETE','/api/trainers/1',token);assert.equal(r.status,409);assert.equal(r.body.error.code,'TRAINER_IN_USE');
 const record={...row,reload:async()=>{},update:async function(values){Object.assign(this,values);},destroy:async()=>{}};
 models.Trainer.create=async()=>record;models.Trainer.findByPk=async()=>record;
 r=await request(server,'POST','/api/trainers',token,{staffId:5,sessionRate:100,status:'Active'});assert.equal(r.status,201);assert.equal(r.body.data.trainer.staffId,5);
 r=await request(server,'PUT','/api/trainers/1',token,{sessionRate:200,status:'Inactive'});assert.equal(r.status,200);assert.equal(r.body.data.trainer.sessionRate,200);
 r=await request(server,'DELETE','/api/trainers/1',token);assert.equal(r.status,204);

});
