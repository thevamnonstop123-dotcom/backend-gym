'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { Notification } = require('../src/models');
const controller = require('../src/controllers/stripe-notification.controller');

test('lists Stripe notifications only for the authenticated role', async () => {
  const originalFindAll = Notification.findAll;
  const expected = [{ notificationId: 7, category: 'stripe' }];
  let query;
  Notification.findAll = async (options) => {
    query = options;
    return expected;
  };

  const response = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  let nextError;

  try {
    await controller.list(
      { user: { role: { name: 'Admin' } } },
      response,
      (error) => { nextError = error; }
    );

    assert.equal(nextError, undefined);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, { data: expected });
    assert.deepEqual(query, {
      where: { category: 'stripe', targetRole: 'admin' },
      order: [['createdAt', 'DESC']],
    });
  } finally {
    Notification.findAll = originalFindAll;
  }
});
