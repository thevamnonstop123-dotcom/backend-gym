'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { randomBytes, randomUUID } = require('node:crypto');

Object.assign(process.env, {
  NODE_ENV: 'test',
  DB_HOST: '127.0.0.1',
  DB_PORT: '1',
  DB_NAME: 'member_status_offline',
  TEST_DB_NAME: 'member_status_offline_test',
  DB_USER: 'offline',
  DB_PASSWORD: '',
  JWT_SECRET: randomBytes(32).toString('hex'),
  JWT_ISSUER: 'route-test',
  JWT_AUDIENCE: 'route-client',
});

const db = require('../src/models');
const memberService = require('../src/services/member.service');

function setup(t) {
  const originals = {
    transaction: db.sequelize.transaction,
    findByPk: db.Member.findByPk,
  };
  const state = { commits: 0, rollbacks: 0, updates: [] };
  const tx = {
    async commit() { state.commits += 1; },
    async rollback() { state.rollbacks += 1; },
  };
  db.sequelize.transaction = async () => tx;
  t.after(() => {
    db.sequelize.transaction = originals.transaction;
    db.Member.findByPk = originals.findByPk;
  });
  return state;
}

test('both direct member update paths reject unsupported statuses before persistence', async t => {
  for (const status of ['expired', 'suspended']) {
    await t.test(`profile rejects ${status}`, async t => {
      const state = setup(t);
      let updateCalls = 0;
      db.Member.findByPk = async () => ({
        member_id: 2,
        full_name: 'Existing',
        previous_names: [],
        async update() { updateCalls += 1; },
      });
      await assert.rejects(
        memberService.updateMemberProfileService('2', { status }),
        error => error.statusCode === 400
      );
      assert.equal(updateCalls, 0);
      assert.equal(state.commits, 0);
      assert.equal(state.rollbacks, 1);
    });

    await t.test(`status rejects ${status}`, async t => {
      setup(t);
      let findCalls = 0;
      db.Member.findByPk = async () => {
        findCalls += 1;
        return {
          async update() { throw new Error('unsupported status reached persistence'); },
        };
      };
      await assert.rejects(
        memberService.updateMemberStatusService('2', status),
        error => error.statusCode === 400
      );
      assert.equal(findCalls, 0);
    });
  }
});

test('all three supported statuses retain profile and dedicated status behavior', async t => {
  for (const status of ['active', 'inactive', 'blocked']) {
    await t.test(`supported profile status ${status}`, async t => {
      const state = setup(t);
      let updated;
      db.Member.findByPk = async () => ({
        member_id: 2,
        async update(values) {
          updated = values;
          Object.assign(this, values);
        },
      });
      const result = await memberService.updateMemberProfileService('2', { status: status.toUpperCase() });
      assert.equal(updated.status, status);
      assert.equal(result.status, status);
      assert.equal(state.commits, 1);
      assert.equal(state.rollbacks, 0);
    });

    await t.test(`supported dedicated status ${status}`, async t => {
      setup(t);
      let updated;
      db.Member.findByPk = async () => ({
        async update(values) {
          updated = values;
          Object.assign(this, values);
        },
      });
      const result = await memberService.updateMemberStatusService('2', status.toUpperCase());
      assert.equal(updated.status, status);
      assert.equal(result.status, status);
    });
  }
});

test('mounted member routes reject unsupported statuses with HTTP 400 and no updates', async t => {
  const app = require('../src/app');
  const { createAccessToken } = require('../src/utils/token');
  const { getAuthConfig } = require('../src/config/env');
  const family = randomUUID();
  const originals = {
    userFind: db.User.findByPk,
    sessionFind: db.AuthSession.findOne,
    transaction: db.sequelize.transaction,
    findByPk: db.Member.findByPk,
  };
  db.User.findByPk = async () => ({
    userId: 1,
    email: 'test@example.test',
    status: 'Active',
    authVersion: 0,
    role: { roleId: 1, name: 'Admin' },
    staff: null,
  });
  db.AuthSession.findOne = async () => ({
    sessionId: 1,
    userId: 1,
    tokenFamily: family,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60000),
  });
  db.sequelize.transaction = async () => ({
    async commit() {},
    async rollback() {},
  });
  db.Member.findByPk = async () => ({
    async update() { throw new Error('unsupported status reached persistence'); },
  });
  t.after(() => {
    db.User.findByPk = originals.userFind;
    db.AuthSession.findOne = originals.sessionFind;
    db.sequelize.transaction = originals.transaction;
    db.Member.findByPk = originals.findByPk;
  });

  const server = await new Promise((resolve, reject) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
    s.once('error', reject);
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const token = createAccessToken({ userId: 1, authVersion: 0, tokenFamily: family }, getAuthConfig());

  function request(method, path, body) {
    return new Promise((resolve, reject) => {
      const payload = JSON.stringify(body);
      const req = http.request({
        host: '127.0.0.1',
        port: server.address().port,
        path,
        method,
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
      }, res => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
      });
      req.on('error', reject);
      req.end(payload);
    });
  }

  for (const status of ['expired', 'suspended']) {
    for (const [method, path] of [
      ['PATCH', '/api/members/2/status'],
      ['PATCH', '/api/members/2'],
      ['PUT', '/api/members/2'],
    ]) {
      const response = await request(method, path, { status });
      assert.equal(response.status, 400);
      assert.equal(typeof response.body.message, 'string');
    }
  }
});
