'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const models = require('../src/models');
const service = require('../src/services/member.service');
test('member profile updates canonical model attributes while preserving submitted name history', async t => {
  const origFind = models.Member.findByPk, origTx = models.sequelize.transaction;
  t.after(() => { models.Member.findByPk = origFind; models.sequelize.transaction = origTx; });
  const tx = { async commit() {}, async rollback() {} };
  let update;
  const member = { member_id: '2', full_name: 'Old Name', previous_names: [], async update(values) { update = values; Object.assign(this, values); }, get() { return { member_id: this.member_id, full_name: this.full_name, previous_names: this.previous_names }; } };
  models.sequelize.transaction = async () => tx;
  models.Member.findByPk = async () => member;
  const result = await service.updateMemberProfileService('2', { full_name: 'New Name' });
  assert.equal(update.full_name, 'New Name');
  assert.deepEqual(update.previous_names, ['Old Name']);
  assert.equal(result.full_name, 'New Name');
  assert.deepEqual(result.previous_names, ['Old Name']);
});
test('member search maps canonical Sequelize fields and returns original snake-case response', async t => {
  const original = models.Member.findAndCountAll;
  t.after(() => { models.Member.findAndCountAll = original; });
  models.Member.findAndCountAll = async opts => {
    assert.equal(opts.order[0][0], 'member_id');
    assert.ok(opts.where[require('sequelize').Op.or].some(term => Object.hasOwn(term, 'full_name')));
    return { count: 1, rows: [{ get: () => ({ memberId: '2', fullName: 'Name', subscriptions: [{ subscriptionId: '3', endDate: '2026-12-31' }] }) }] };
  };
  const result = await service.listMembersService({ q: 'Name' });
  assert.equal(result.data[0].member_id, '2');
  assert.equal(result.data[0].full_name, 'Name');
  assert.equal(result.data[0].subscriptions[0].subscription_id, '3');
});
