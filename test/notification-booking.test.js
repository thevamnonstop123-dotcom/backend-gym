'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const db=require('../src/models');const service=require('../src/services/class-booking.service');const notifications=require('../src/services/notification.service');
test('booking event is created inside the booking transaction',async t=>{
 const old={transaction:db.sequelize.transaction,cls:db.GymClass.findByPk,member:db.Member.findByPk,find:db.ClassBooking.findOne,count:db.ClassBooking.count,create:db.ClassBooking.create,notify:notifications.bookingEvent};
 t.after(()=>{db.sequelize.transaction=old.transaction;db.GymClass.findByPk=old.cls;db.Member.findByPk=old.member;db.ClassBooking.findOne=old.find;db.ClassBooking.count=old.count;db.ClassBooking.create=old.create;notifications.bookingEvent=old.notify;});
 const tx={LOCK:{UPDATE:'UPDATE'}};db.sequelize.transaction=fn=>fn(tx);
 db.GymClass.findByPk=async()=>({status:'scheduled',startsAt:new Date(Date.now()+60000),capacity:10});db.Member.findByPk=async()=>({status:'active'});db.ClassBooking.findOne=async()=>null;db.ClassBooking.count=async()=>0;db.ClassBooking.create=async fields=>({...fields,bookingId:8});let seen;
 notifications.bookingEvent=async(event,transaction)=>{seen={event,transaction}};
 await service.createBooking({classId:2,memberId:3},1);
 assert.equal(seen.transaction,tx);assert.equal(seen.event.bookingId,8);assert.equal(seen.event.action,'created');
});
test('booking cancellation emits its own event inside the transaction',async t=>{
 const old={transaction:db.sequelize.transaction,find:db.ClassBooking.findByPk,notify:notifications.bookingEvent};
 t.after(()=>{db.sequelize.transaction=old.transaction;db.ClassBooking.findByPk=old.find;notifications.bookingEvent=old.notify});
 const tx={LOCK:{UPDATE:'UPDATE'}};db.sequelize.transaction=fn=>fn(tx);let saved=false,seen;
 db.ClassBooking.findByPk=async()=>({status:'booked',classId:2,memberId:3,save:async()=>{saved=true}});
 notifications.bookingEvent=async(event,transaction)=>{assert.equal(saved,true);seen={event,transaction}};
 await service.cancelBooking(8,1);assert.equal(seen.transaction,tx);assert.equal(seen.event.action,'cancelled');assert.equal(seen.event.bookingId,8);
});
