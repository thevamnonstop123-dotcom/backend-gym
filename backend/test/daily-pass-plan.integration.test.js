'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');

process.env.NODE_ENV = 'test';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_NAME = 'otm_gym_daily_pass_route_test';
process.env.TEST_DB_NAME = 'otm_gym_daily_pass_route_test_isolated';
process.env.DB_USER = 'daily_pass_route_test_user';
process.env.DB_PASSWORD = 'daily-pass-route-test-password';
process.env.JWT_SECRET = 'daily-pass-route-test-signing-secret-that-is-longer-than-32-bytes';
process.env.JWT_ISSUER = 'otm-gym-daily-pass-route-test';
process.env.JWT_AUDIENCE = 'otm-gym-daily-pass-route-test-client';

const app = require('../src/app');
const models = require('../src/models');

function listen() {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1');
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });
}

function createDailyPass(server, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const request = http.request({
      host: '127.0.0.1',
      port: server.address().port,
      method: 'POST',
      path: '/api/daily-pass-plans',
      headers: {
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(body)
      }
    }, (response) => {
      let responseBody = '';
      response.on('data', (chunk) => { responseBody += chunk; });
      response.on('end', () => resolve({
        status: response.statusCode,
        body: JSON.parse(responseBody)
      }));
    });
    request.on('error', reject);
    request.end(body);
  });
}

test('daily pass creation writes the migration-backed model fields', async () => {
  const originalCreate = models.DailyPass.create;
  const originalError = console.error;
  let createdValues;
  models.DailyPass.create = async (values) => {
    createdValues = values;
    return {
      get: () => ({ dailyPassId: 7, ...values })
    };
  };
  console.error = () => {};
  const server = await listen();

  try {
    const response = await createDailyPass(server, {
      tier: 'Express',
      price: 8000,
      facilities: ['Gym floor', 'Locker'],
      status: 'active',
      announced: false
    });

    assert.equal(response.status, 201);
    assert.deepEqual(createdValues, {
      tier: 'express',
      price: 8000,
      facilities: ['Gym floor', 'Locker'],
      status: 'active',
      announced: false
    });
    assert.deepEqual(response.body.data, {
      id: 7,
      dailyPassId: 7,
      tier: 'express',
      name: 'express',
      price: 8000,
      currency: 'MMK',
      facilities: ['Gym floor', 'Locker'],
      status: 'active',
      announced: false,
      createdAt: null
    });
  } finally {
    console.error = originalError;
    models.DailyPass.create = originalCreate;
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
  }
});

