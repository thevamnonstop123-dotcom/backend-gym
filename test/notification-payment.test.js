'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const db=require('../src/models');const notifications=require('../src/services/notification.service');
const { createPaymentRecord }=require('../src/services/payment.service');
test('successful positive partial receipt emits one payment event within the supplied transaction',async t=>{
 const old={create:db.Payment.create,event:notifications.createEvent};t.after(()=>{db.Payment.create=old.create;notifications.createEvent=old.event});
 const tx={};let received;
 db.Payment.create=async fields=>({...fields,payment_id:51});
 notifications.createEvent=async(event,transaction)=>{received={event,transaction};};
 await createPaymentRecord({receipt_no:'fixture',amount:40,base_amount_snapshot:100,remaining_amount:60,status:'partial'},tx);
 assert.equal(received.transaction,tx);assert.equal(received.event.eventKey,'payment:51');assert.equal(received.event.category,'payment');
});
test('zero, failed and refunded receipts produce no notification',async t=>{
 const old={create:db.Payment.create,event:notifications.createEvent};t.after(()=>{db.Payment.create=old.create;notifications.createEvent=old.event});
 db.Payment.create=async fields=>({...fields,payment_id:52});notifications.createEvent=async()=>assert.fail('unexpected notification');
 for(const row of [{amount:0,status:'pending'},{amount:25,status:'failed'},{amount:25,status:'refunded'}]) await createPaymentRecord({receipt_no:'fixture',base_amount_snapshot:100,...row},{});
});
test('full payments and separate installments use distinct receipt identities',async t=>{
 const old={create:db.Payment.create,event:notifications.createEvent};t.after(()=>{db.Payment.create=old.create;notifications.createEvent=old.event});
 let next=100;db.Payment.create=async fields=>({...fields,payment_id:++next});const events=[];notifications.createEvent=async event=>events.push(event);
 await createPaymentRecord({receipt_no:'a',amount:100,base_amount_snapshot:100,status:'paid'},{});
 await createPaymentRecord({receipt_no:'b',amount:30,base_amount_snapshot:100,remaining_amount:70,status:'partial'},{});
 assert.deepEqual(events.map(e=>e.eventKey),['payment:101','payment:102']);
 assert.match(events[0].message,/100\.00/);assert.match(events[1].message,/30\.00/);
});
