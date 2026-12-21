'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');

process.env.NODE_ENV = 'test';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_NAME = 'otm_gym_route_test';
process.env.TEST_DB_NAME = 'otm_gym_route_test_isolated';
process.env.DB_USER = 'route_test_user';
process.env.DB_PASSWORD = 'route-test-password';
process.env.JWT_SECRET = 'route-test-signing-secret-that-is-longer-than-32-bytes';
process.env.JWT_ISSUER = 'otm-gym-route-test';
process.env.JWT_AUDIENCE = 'otm-gym-route-test-client';

const app = require('../../src/app');
const models = require('../../src/models');
const ROLES = require('../../src/constants/rbac/roles');
const { getAuthConfig } = require('../../src/config/env');
const { createAccessToken } = require('../../src/utils/token');

const tokenFamily = 'c4d5f81d-04eb-43f9-b756-0e82119077ea';

function request(server, method, pathname, { body, token } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const request_ = http.request(
      {
        host: '127.0.0.1',
        port: server.address().port,
        method,
        path: pathname,
        headers: {
          ...((method === 'POST' && ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout'].includes(pathname))
            ? { 'x-csrf-protection': '1' }
            : {}),
          ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {})
        }
      },
      (response) => {
        let responseBody = '';
        response.on('data', (chunk) => { responseBody += chunk; });
        response.on('end', () => resolve({
          status: response.statusCode,
          headers: response.headers,
          body: JSON.parse(responseBody)
        }));
      }
    );
    request_.on('error', reject);
    request_.end(payload);
  });
}

function rawRequest(server, method, pathname, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const request_ = http.request(
      {
        host: '127.0.0.1',
        port: server.address().port,
        method,
        path: pathname,
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(body),
          ...headers
        }
      },
      (response) => {
        let responseBody = '';
        response.on('data', (chunk) => { responseBody += chunk; });
        response.on('end', () => resolve({
          status: response.statusCode,
          headers: response.headers,
          body: JSON.parse(responseBody)
        }));
      }
    );
    request_.on('error', reject);
    request_.end(body);
  });
}

function listen(app_) {
  return new Promise((resolve, reject) => {
    const server = app_.listen(0, '127.0.0.1');
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });
}

test('router-level protection preserves public auth routes and role policies', async () => {
  const original = {
    transaction: models.sequelize.transaction,
    userFindByPk: models.User.findByPk,
    userFindOne: models.User.findOne,
    userFindAndCountAll: models.User.findAndCountAll,
    userCreate: models.User.create,
    roleFindOne: models.Role.findOne,
    roleFindAll: models.Role.findAll,
    sessionFindOne: models.AuthSession.findOne,
    sessionUpdate: models.AuthSession.update,
    consoleError: console.error,
    membershipPlanFindAll: models.MembershipPlan.findAll,
    membershipPlanCreate: models.MembershipPlan.create,
    membershipSettingsFindOrCreate: models.MembershipSettings.findOrCreate,
    dailyPassFindAll: models.DailyPass.findAll,
    promotionFindAll: models.Promotion.findAll,
    promotionFindOne: models.Promotion.findOne,
    promotionCreate: models.Promotion.create,
    paymentFindAll: models.Payment.findAll
  };
  let currentRole = ROLES.ADMIN;
  let registrationFee = null;

  models.sequelize.transaction = async (callback) => {
    const transaction = { LOCK: { UPDATE: 'UPDATE' }, async commit() {}, async rollback() {} };
    return typeof callback === 'function' ? callback(transaction) : transaction;
  };
  models.User.findByPk = async () => ({
    userId: 41,
    email: 'route-test@example.test',
    status: 'Active',
    authVersion: 0,
    role: { roleId: 1, name: currentRole },
    staff: null,
    async update() {}
  });
  models.User.findOne = async () => null;
  models.User.findAndCountAll = async () => ({
    count: 1,
    rows: [{
      userId: 43,
      email: 'unlinked@example.test',
      status: 'Active',
      passwordHash: 'must-not-be-returned',
      authVersion: 8,
      role: { roleId: 2, name: ROLES.RECEPTIONIST }
    }]
  });
  models.User.create = async ({ email, roleId }) => ({ userId: 42, email, roleId });
  models.Role.findOne = async ({ where }) => ({ roleId: 1, name: where.name });
  models.Role.findAll = async () => [...Object.values(ROLES)].sort().map((name, index) => ({
    roleId: index + 1,
    name
  }));
  models.AuthSession.findOne = async () => ({
    sessionId: 1,
    userId: 41,
    tokenFamily,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000)
  });
  models.AuthSession.update = async () => [1];
  models.MembershipPlan.findAll = async () => [{
    plan_id: '9007199254740993', name: 'Standard', duration_months: 1,
    price: '100.10', registration_fee: '0.00', currency: 'MMK', status: 'active'
  }];
  models.MembershipPlan.create = async (values) => ({ plan_id: '2', ...values });
  models.MembershipSettings.findOrCreate = async ({ where, defaults }) => {
    let created = false;
    if (registrationFee === null) {
      registrationFee = defaults.registration_fee;
      created = true;
    }
    return [{
      id: where.id,
      registration_fee: registrationFee,
      async update(values) {
        registrationFee = values.registration_fee;
        this.registration_fee = registrationFee;
      }
    }, created];
  };
  models.DailyPass.findAll = async () => [{
    daily_pass_id: '9007199254740994', tier: 'standard', price: '10.10', currency: 'MMK', status: 'active'
  }];
  models.Promotion.findAll = async () => [{
    toJSON: () => ({ promotion_id: '3', code: 'SAVE10', title: 'Save', benefit_type: 'discount_percent', discount_percent: '10.00', status: 'active', announced: 1 })
  }];
  models.Promotion.findOne = async () => null;
  models.Promotion.create = async (values) => ({ toJSON: () => ({ promotion_id: '4', ...values }) });
  models.Payment.findAll = async () => [
    {
      payment_id: '5', receipt_no: 'R-5', currency: 'MMK', paid_at: '2026-12-11T00:00:00.000Z',
      item_name_snapshot: 'Standard', base_amount_snapshot: '100.10', promo_code_snapshot: 'SAVE10',
      discount_amount_snapshot: '0.10', paid_amount_snapshot: '100.00', member: { fullName: 'Member' }
    },
    {
      payment_id: '6', receipt_no: 'R-6', currency: 'MMK', paid_at: '2026-12-11T00:00:00.000Z',
      amount: '900.00', member: { fullName: 'Legacy member' }
    }
  ];
  console.error = () => {};

  const server = await listen(app);
  const accessToken = createAccessToken(
    { userId: 41, authVersion: 0, tokenFamily },
    getAuthConfig()
  );

  try {
    assert.equal((await request(server, 'POST', '/api/auth/login', { body: {} })).status, 400);
    const malformedLogin = await rawRequest(
      server,
      'POST',
      '/api/auth/login',
      '{',
      { 'x-csrf-protection': '1' }
    );
    assert.equal(malformedLogin.status, 400);
    assert.equal(malformedLogin.headers['cache-control'], 'no-store');
    assert.equal(malformedLogin.body.error.code, 'INVALID_JSON');
    assert.equal((await request(server, 'POST', '/api/auth/refresh')).status, 401);
    assert.equal((await request(server, 'POST', '/api/auth/logout')).status, 200);
    assert.equal((await request(server, 'GET', '/api/auth/me')).status, 401);
    assert.equal((await request(server, 'POST', '/api/auth/logout-all')).status, 401);
    assert.equal((await request(server, 'GET', '/api/roles')).status, 401);
    assert.equal((await request(server, 'GET', '/api/users/unlinked')).status, 401);
    assert.equal((await request(server, 'GET', '/api/membership-settings')).status, 401);

    for (const role of Object.values(ROLES)) {
      currentRole = role;
      assert.equal(
        (await request(server, 'POST', '/api/auth/logout-all', { token: accessToken })).status,
        200
      );
    }

    currentRole = ROLES.RECEPTIONIST;
    assert.equal(
      (await request(server, 'GET', '/api/roles', { token: accessToken })).status,
      403
    );
    assert.equal(
      (await request(server, 'GET', '/api/users/unlinked', { token: accessToken })).status,
      403
    );
    assert.equal(
      (await request(server, 'POST', '/api/users', {
        token: accessToken,
        body: { email: 'new@example.test', password: 'password8', role: ROLES.TRAINER }
      })).status,
      403
    );
    assert.equal(
      (await request(server, 'GET', '/api/membership-settings', { token: accessToken })).status,
      200
    );
    assert.equal(
      (await request(server, 'PUT', '/api/membership-settings', {
        token: accessToken,
        body: { registration_fee: '25000.00' }
      })).status,
      403
    );

    currentRole = ROLES.ADMIN;
    const membershipSettings = await request(
      server,
      'GET',
      '/api/membership-settings',
      { token: accessToken }
    );
    assert.equal(membershipSettings.status, 200);
    assert.equal(membershipSettings.body.registration_fee, 30000);
    const updatedMembershipSettings = await request(
      server,
      'PATCH',
      '/api/membership-settings',
      { token: accessToken, body: { registration_fee: '25000.00' } }
    );
    assert.equal(updatedMembershipSettings.status, 200);
    assert.equal(updatedMembershipSettings.body.registration_fee, 25000);
    assert.equal(
      (await request(server, 'PATCH', '/api/membership-settings', {
        token: accessToken,
        body: { registration_fee: '-1.00' }
      })).status,
      400
    );
    const roles = await request(server, 'GET', '/api/roles', { token: accessToken });
    assert.equal(roles.status, 200);
    assert.deepEqual(roles.body.data.roles, [
      { roleId: 1, name: ROLES.ACCOUNTANT },
      { roleId: 2, name: ROLES.ADMIN },
      { roleId: 3, name: ROLES.RECEPTIONIST },
      { roleId: 4, name: ROLES.TRAINER }
    ]);

    const unlinked = await request(server, 'GET', '/api/users/unlinked?page=1&limit=10', {
      token: accessToken
    });
    assert.equal(unlinked.status, 200);
    assert.deepEqual(unlinked.body.data.pagination, {
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1
    });
    assert.deepEqual(unlinked.body.data.users, [{
      userId: 43,
      email: 'unlinked@example.test',
      status: 'Active',
      role: { roleId: 2, name: ROLES.RECEPTIONIST }
    }]);
    assert.equal(JSON.stringify(unlinked.body).includes('passwordHash'), false);
    assert.equal(JSON.stringify(unlinked.body).includes('authVersion'), false);
    assert.equal(
      (await request(server, 'GET', '/api/users/unlinked?limit=101', {
        token: accessToken
      })).status,
      400
    );

    assert.equal(
      (await request(server, 'POST', '/api/users', {
        token: accessToken,
        body: { email: 'new@example.test', password: 'password8', role: ROLES.TRAINER }
      })).status,
      201
    );

    assert.equal((await request(server, 'GET', '/api/membership-plans')).status, 401);
    assert.equal((await request(server, 'GET', '/api/history-analytics')).status, 401);
    currentRole = ROLES.RECEPTIONIST;
    const plans = await request(server, 'GET', '/api/membership-plans', { token: accessToken });
    assert.equal(plans.status, 200);
    assert.equal(plans.body.data[0].plan_id, '9007199254740993');
    assert.equal((await request(server, 'POST', '/api/membership-plans', {
      token: accessToken, body: { name: 'New', durationMonths: 1, price: '1.00', currency: 'MMK' }
    })).status, 403);
    const passes = await request(server, 'GET', '/api/daily-pass-plans', { token: accessToken });
    assert.equal(passes.status, 200);
    assert.equal(passes.body.data[0].daily_pass_id, '9007199254740994');
    const promotions = await request(server, 'GET', '/api/promotions', { token: accessToken });
    assert.equal(promotions.status, 200);
    assert.equal(promotions.body.success, true);
    assert.equal((await request(server, 'GET', '/api/history-analytics', { token: accessToken })).status, 403);
    currentRole = ROLES.ACCOUNTANT;
    const analytics = await request(server, 'GET', '/api/history-analytics?limit=10', { token: accessToken });
    assert.equal(analytics.status, 200);
    assert.equal(analytics.body.data.summary.grossAmount, '100.10');
    assert.equal(analytics.body.data.summary.netRevenue, '100.00');
    assert.equal(analytics.body.data.summary.missingHistoricalDataCount, 1);
    assert.equal(analytics.body.data.salesSnapshots[1].base_price_snapshot, null);
    assert.equal(analytics.body.data.salesSnapshots[1].final_amount_snapshot, null);
    const invalidAnalytics = await request(server, 'GET', '/api/history-analytics?category=unknown', { token: accessToken });
    assert.equal(invalidAnalytics.status, 400);
    assert.equal(invalidAnalytics.body.error.code, 'VALIDATION_ERROR');
    currentRole = ROLES.ADMIN;
    const createdPromotion = await request(server, 'POST', '/api/promotions', {
      token: accessToken,
      body: { code: 'SAVE10', title: 'Save', benefitType: 'discount_percent', discountPercent: '10.00' }
    });
    assert.equal(createdPromotion.status, 201);
    assert.equal(createdPromotion.body.data.benefit_type, 'discount_percent');
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    models.sequelize.transaction = original.transaction;
    models.User.findByPk = original.userFindByPk;
    models.User.findOne = original.userFindOne;
    models.User.findAndCountAll = original.userFindAndCountAll;
    models.User.create = original.userCreate;
    models.Role.findOne = original.roleFindOne;
    models.Role.findAll = original.roleFindAll;
    models.AuthSession.findOne = original.sessionFindOne;
    models.AuthSession.update = original.sessionUpdate;
    models.MembershipPlan.findAll = original.membershipPlanFindAll;
    models.MembershipPlan.create = original.membershipPlanCreate;
    models.MembershipSettings.findOrCreate = original.membershipSettingsFindOrCreate;
    models.DailyPass.findAll = original.dailyPassFindAll;
    models.Promotion.findAll = original.promotionFindAll;
    models.Promotion.findOne = original.promotionFindOne;
    models.Promotion.create = original.promotionCreate;
    models.Payment.findAll = original.paymentFindAll;
    console.error = original.consoleError;
  }
});
