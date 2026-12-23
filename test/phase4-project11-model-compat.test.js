'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'offline', TEST_DB_NAME: 'offline_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'offline', DB_PASSWORD: '' });
const models = require('../src/models');
const { checkIn } = require('../src/services/gym-attendance.service');
test('Project11 gym check-in queries the canonical Baka subscription attributes', async t => {
  const saved = [models.sequelize.transaction,models.Member.findByPk,models.Subscription.findOne,models.GymMemberAttendance.findOne,models.GymMemberAttendance.create];
  t.after(() => { [models.sequelize.transaction,models.Member.findByPk,models.Subscription.findOne,models.GymMemberAttendance.findOne,models.GymMemberAttendance.create] = saved; });
  models.sequelize.transaction = async cb => cb({ LOCK: { UPDATE: 'UPDATE' } });
  models.Member.findByPk = async () => ({ status: 'active' });
  models.Subscription.findOne = async options => { assert.equal(options.where.member_id, 7); assert.equal(options.order[0][0], 'subscription_id'); return { subscription_id: 1 }; };
  models.GymMemberAttendance.findOne = async () => null;
  models.GymMemberAttendance.create = async input => input;
  assert.equal((await checkIn(7, 1)).memberId, 7);
});
