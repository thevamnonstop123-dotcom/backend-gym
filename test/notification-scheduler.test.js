'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const { classifySubscription,createScheduler }=require('../src/services/notification-scheduler.service');
test('Yangon reminder and final expiration boundaries respect activation and changed expiry',()=>{
 const now=new Date('2026-12-31T18:00:00Z');const cutoff=new Date('2026-12-01T00:00:00Z');
 const upcoming={subscription_id:'12',status:'active',start_date:null,end_date:new Date('2027-01-08T16:00:00Z')};
 assert.equal(classifySubscription(upcoming,now,cutoff).type,'subscription_expiring');
 assert.equal(classifySubscription({...upcoming,status:'cancel'},now,cutoff),null);
 assert.equal(classifySubscription({...upcoming,end_date:new Date('2026-12-31T17:59:00Z'),status:'inactive'},now,cutoff).type,'subscription_expired');
 assert.equal(classifySubscription({...upcoming,end_date:new Date('2026-11-30T00:00:00Z')},now,cutoff),null);
});
test('scheduler prevents overlapping runs and drains work on stop',async()=>{
 let finish;let calls=0;const work=new Promise(resolve=>{finish=resolve});let tick;
 const scheduler=createScheduler({run:()=>{calls++;return work},setTimer:fn=>{tick=fn;return 1},clearTimer:()=>{}});
 scheduler.start();tick();assert.equal(calls,1);let stopped=false;const done=scheduler.stop().then(()=>{stopped=true});await Promise.resolve();assert.equal(stopped,false);finish();await done;assert.equal(stopped,true);
});
test('renewal changes the cycle and missed days are not backfilled',()=>{
 const now=new Date('2027-01-01T04:00:00Z'),activation=new Date('2026-12-01T00:00:00Z');
 const base={subscription_id:'2',status:'active',start_date:null,end_date:new Date('2027-01-08T04:00:00Z')};
 const one=classifySubscription(base,now,activation);
 const renewed=classifySubscription({...base,end_date:new Date('2027-01-07T04:00:00Z')},now,activation);
 assert.notEqual(one.eventKey,renewed.eventKey);
 assert.equal(classifySubscription({...base,end_date:new Date('2027-01-09T04:00:00Z')},now,activation),null);
 assert.equal(classifySubscription({...base,start_date:new Date('2027-01-02T00:00:00Z')},now,activation),null);
 assert.equal(classifySubscription({...base,status:'switched'},now,activation),null);
});
