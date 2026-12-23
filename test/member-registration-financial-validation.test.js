'use strict';
// These unit tests isolate existing payment workflows; notification behavior is tested separately.
require('../src/services/notification.service').createEvent = async () => null;
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { randomBytes, randomUUID } = require('node:crypto');
Object.assign(process.env, { NODE_ENV:'test', DB_NAME:'offline', TEST_DB_NAME:'offline_test', DB_HOST:'127.0.0.1', DB_PORT:'1', DB_USER:'offline', DB_PASSWORD:'', JWT_SECRET:randomBytes(32).toString('hex'), JWT_ISSUER:'route-test', JWT_AUDIENCE:'route-client' });
const db = require('../src/models');
const { registerMemberService } = require('../src/services/memberLifecycle.service');

function setup(t) {
  const originals = { tx:db.sequelize.transaction, memberMax:db.Member.max, memberFind:db.Member.findOne, memberCreate:db.Member.create, subMax:db.Subscription.max, subFind:db.Subscription.findOne, subCreate:db.Subscription.create, payMax:db.Payment.max, payCreate:db.Payment.create, plan:db.MembershipPlan.findByPk, settings:db.MembershipSettings.findOrCreate, promo:db.Promotion.findByPk };
  const state = { total:120, writes:[], commits:0, rollbacks:0 };
  const tx = { LOCK:{UPDATE:'UPDATE'}, async commit(){state.commits++}, async rollback(){state.rollbacks++} };
  db.sequelize.transaction=async()=>tx;
  db.Member.max=db.Subscription.max=db.Payment.max=async()=>0;
  db.Member.findOne=db.Subscription.findOne=async()=>null;
  db.MembershipPlan.findByPk=async()=>({plan_id:1,name:'Plan',duration_months:1,price:'100.00',status:'active'});
  db.MembershipSettings.findOrCreate=async()=>[{registration_fee:state.total===0?'0.00':'20.00'},false];
  db.Promotion.findByPk=async()=>({promotion_id:1,code:'FREE',status:'active',benefit_type:'discount_percent',discount_percent:'100',max_uses:null,used_count:0,async increment(){state.writes.push('promotion')}});
  db.Member.create=async v=>(state.writes.push('member'),{...v,member_id:1});
  db.Subscription.create=async v=>(state.writes.push('subscription'),{...v,subscription_id:1});
  db.Payment.create=async v=>(state.writes.push('payment'),{...v,payment_id:1});
  t.after(()=>{db.sequelize.transaction=originals.tx;db.Member.max=originals.memberMax;db.Member.findOne=originals.memberFind;db.Member.create=originals.memberCreate;db.Subscription.max=originals.subMax;db.Subscription.findOne=originals.subFind;db.Subscription.create=originals.subCreate;db.Payment.max=originals.payMax;db.Payment.create=originals.payCreate;db.MembershipPlan.findByPk=originals.plan;db.MembershipSettings.findOrCreate=originals.settings;db.Promotion.findByPk=originals.promo});
  return state;
}
const base={full_name:'Test Member',phone:'09123456789',plan_id:1};
test('invalid registration amounts fail and roll back without persistence', async t=>{
  const state=setup(t);
  for(const [label,value,total] of [['negative',-5,120],['negative fraction',-0.001,120],['overpayment',121,120],['overpayment before rounding',120.001,120],['zero-total overpayment',10,0],['nonnumeric','not-a-number',120],['empty string','',120],['whitespace','  ',120],['infinity',Infinity,120],['NaN',NaN,120],['boolean',true,120],['array',[],120],['object',{},120]]){
    await t.test(label,async()=>{state.total=total;state.writes=[];state.commits=0;state.rollbacks=0;await assert.rejects(registerMemberService({...base,paid_amount:value,...(total===0?{promotion_id:1}:{})}),e=>e.statusCode===400);assert.deepEqual(state.writes,[]);assert.equal(state.commits,0);assert.equal(state.rollbacks,1)});
  }
});
test('valid registration amounts preserve payment and registration behavior', async t=>{
  const state=setup(t);
  for(const [label,value,total,amount,status,member] of [['zero',0,120,0,'pending',false],['partial',40,120,40,'partial',false],['full',120,120,120,'paid',true],['numeric string','40.00',120,40,'partial',false],['padded numeric string',' 40.00 ',120,40,'partial',false],['omitted',undefined,120,120,'paid',true],['null',null,120,120,'paid',true],['zero total zero',0,0,0,'paid',true]]){
    await t.test(label,async()=>{state.total=total;state.writes=[];state.commits=0;state.rollbacks=0;const result=await registerMemberService({...base,paid_amount:value,...(total===0?{promotion_id:1}:{})});assert.equal(result.payment.amount,amount);assert.equal(result.payment.status,status);assert.equal(Boolean(result.member),member);assert.equal(Boolean(result.subscription),member);assert.equal(state.commits,1);assert.equal(state.rollbacks,0)});
  }
});
test('mounted registration route responds 400 to invalid amounts without writes',async t=>{
  const state=setup(t), app=require('../src/app'), {createAccessToken}=require('../src/utils/token'), {getAuthConfig}=require('../src/config/env');
  const oldUser=db.User.findByPk,oldSession=db.AuthSession.findOne,family=randomUUID();
  db.User.findByPk=async()=>({userId:1,email:'test@example.test',status:'Active',authVersion:0,role:{roleId:1,name:'Admin'},staff:null});
  db.AuthSession.findOne=async()=>({sessionId:1,userId:1,tokenFamily:family,revokedAt:null,expiresAt:new Date(Date.now()+60000)});
  t.after(()=>{db.User.findByPk=oldUser;db.AuthSession.findOne=oldSession});
  const server=await new Promise((resolve,reject)=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));s.once('error',reject)});t.after(()=>new Promise(resolve=>server.close(resolve)));
  const token=createAccessToken({userId:1,authVersion:0,tokenFamily:family},getAuthConfig());
  const request=body=>new Promise((resolve,reject)=>{const req=http.request({host:'127.0.0.1',port:server.address().port,path:'/api/members/register',method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'}},res=>{let data='';res.on('data',chunk=>data+=chunk);res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(data)}))});req.on('error',reject);req.end(JSON.stringify(body))});
  for(const value of [-5,'not-a-number','',121,[],{}]){state.writes=[];state.commits=0;state.rollbacks=0;const r=await request({...base,paid_amount:value});assert.equal(r.status,400);assert.equal(r.body.error.code,'VALIDATION_ERROR');assert.equal(typeof r.body.error.message,'string');assert.deepEqual(state.writes,[]);assert.equal(state.commits,0);assert.equal(state.rollbacks,1)}
  state.total=0;state.writes=[];state.commits=0;state.rollbacks=0;const r=await request({...base,paid_amount:10,promotion_id:1});assert.equal(r.status,400);assert.deepEqual(state.writes,[]);assert.equal(state.commits,0);assert.equal(state.rollbacks,1);
});
