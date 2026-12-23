'use strict';
const { Op } = require('sequelize');
const db = require('../models');
const { toMyanmarDateOnly } = require('../utils/dateTime');
const notifications = require('./notification.service');

function classifySubscription(subscription, now, activation) {
  if (!['active','inactive'].includes(subscription.status) || !subscription.end_date) return null;
  const end = new Date(subscription.end_date);
  if (Number.isNaN(end.getTime()) || end < activation || (subscription.start_date && new Date(subscription.start_date) > now)) return null;
  const identity = `${subscription.subscription_id}:${end.toISOString()}`;
  if (end < now) return { type:'subscription_expired', eventKey:`subscription:expired:${identity}` };
  if (subscription.status !== 'active') return null;
  const today = toMyanmarDateOnly(now), expiry = toMyanmarDateOnly(end);
  const days = (Date.parse(`${expiry}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000;
  if (days < 0 || days > 7) return null;
  return { type:'subscription_expiring', eventKey:`subscription:expiring:${identity}:${today}` };
}

async function runReminders(now = new Date()) {
  const marker = await db.Notification.findOne({where:{eventKey:'notification:activation:v1'},attributes:['createdAt']});
  if (!marker?.createdAt) throw new Error('Notification activation marker is missing.');
  const activation = new Date(marker.createdAt);
  const today = toMyanmarDateOnly(now);
  const maxEnd = new Date(new Date(`${today}T00:00:00+06:30`).getTime() + 8*86400000);
  let last = '0';
  for (;;) {
    const rows = await db.Subscription.findAll({
      attributes:['subscription_id'],
      where:{subscription_id:{[Op.gt]:last},status:{[Op.in]:['active','inactive']},end_date:{[Op.gte]:activation,[Op.lt]:maxEnd}},
      order:[['subscription_id','ASC']],limit:100
    });
    if (!rows.length) break;
    for (const row of rows) {
      last = row.subscription_id;
      await db.sequelize.transaction(async transaction => {
        const subscription = await db.Subscription.findByPk(row.subscription_id,{transaction,lock:transaction.LOCK.UPDATE});
        if (!subscription) return;
        const event = classifySubscription(subscription,now,activation);
        if (!event) return;
        await notifications.createEvent({
          category:'subscription',type:event.type,eventKey:event.eventKey,roles:['Admin','Receptionist'],
          title:event.type==='subscription_expired'?'Membership expired':'Membership expiring soon',
          message:event.type==='subscription_expired'?'A membership has expired.':'A membership is expiring soon.',
          memberId:subscription.member_id,subscriptionId:subscription.subscription_id
        },transaction);
      });
    }
  }
}

function createScheduler({ run = runReminders, intervalMs = 15*60*1000, setTimer = setInterval, clearTimer = clearInterval } = {}) {
  let timer = null, inFlight = null, stopped = true;
  function tick() {
    if (stopped || inFlight) return;
    try { inFlight = Promise.resolve(run()).catch(() => console.error('Notification scheduler run failed.')).finally(()=>{inFlight=null;}); }
    catch { console.error('Notification scheduler run failed.'); }
  }
  return {
    start() { if (!stopped) return; stopped=false; tick(); timer=setTimer(tick,intervalMs); },
    async stop() { stopped=true; if(timer!==null)clearTimer(timer); timer=null; if(inFlight)await inFlight; }
  };
}
module.exports={classifySubscription,runReminders,createScheduler};
