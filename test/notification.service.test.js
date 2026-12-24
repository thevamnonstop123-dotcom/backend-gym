'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../src/models');
const service = require('../src/services/notification.service');

test('automatic event writes notification and recipient rows in the supplied transaction', async (t) => {
  const original = { find: db.User.findAll, create: db.Notification.create, recipients: db.NotificationRecipient.bulkCreate };
  t.after(() => { db.User.findAll=original.find; db.Notification.create=original.create; db.NotificationRecipient.bulkCreate=original.recipients; });
  const tx = {};
  db.User.findAll = async () => [{ userId: 1 }, { userId: 2 }];
  db.Notification.create = async (fields, options) => { assert.equal(options.transaction,tx); assert.equal(fields.eventKey,'payment:17'); return { notificationId: 25 }; };
  db.NotificationRecipient.bulkCreate = async (rows,options) => { assert.equal(options.transaction,tx); assert.deepEqual(rows.map(r=>r.recipientUserId),[1,2]); };
  await service.createEvent({ category:'payment', type:'payment_received', eventKey:'payment:17', title:'Payment received', message:'Payment recorded', roles:['Admin'] },tx);
});

test('event rejects missing transaction and does not create unprotected notifications', async () => {
  await assert.rejects(service.createEvent({ category:'payment', eventKey:'payment:17' }), /transaction/i);
});

test('announcements include Trainers selected by role without class ownership', async (t) => {
  const old = { find: db.User.findAll, create: db.Notification.create, recipients: db.NotificationRecipient.bulkCreate };
  t.after(() => { db.User.findAll=old.find; db.Notification.create=old.create; db.NotificationRecipient.bulkCreate=old.recipients; });
  db.User.findAll=async()=>[{userId:4,role:{name:'Trainer'},staff:{status:'Active'}}];
  db.Notification.create=async()=>({notificationId:1});
  let rows; db.NotificationRecipient.bulkCreate=async values=>{rows=values;};
  await service.createEvent({category:'announcement',title:'News',message:'Hello',type:'announcement',roles:['Trainer']},{});
  assert.deepEqual(rows.map(row=>row.recipientUserId),[4]);
});

test('only the event-key unique index is treated as a duplicate event', async t => {
  const {UniqueConstraintError}=require('sequelize');
  const oldFind=db.User.findAll, oldCreate=db.Notification.create;
  t.after(()=>{db.User.findAll=oldFind;db.Notification.create=oldCreate});
  db.User.findAll=async()=>[];
  db.Notification.create=async()=>{throw new UniqueConstraintError({fields:{notifications_event_key_unique:'payment:17'}})};
  assert.equal(await service.createEvent({category:'payment',eventKey:'payment:17',roles:['Admin']},{}),null);
  db.Notification.create=async()=>{throw new UniqueConstraintError({fields:{other_unique:'x'}})};
  await assert.rejects(service.createEvent({category:'payment',eventKey:'payment:17',roles:['Admin']},{}),UniqueConstraintError);
});
