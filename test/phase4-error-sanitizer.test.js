'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sanitizeErrorResponses = require('../src/middleware/sanitize-error-responses');
const memberService = require('../src/services/member.service');
const memberLifecycleService = require('../src/services/memberLifecycle.service');
const { markSafeApplicationError } = require('../src/utils/safe-error-log');

test('renamed sanitizer remains mounted and exported under its neutral name', () => {
  assert.equal(sanitizeErrorResponses.name, 'sanitizeErrorResponses');
  const app = require('../src/app');
  const stack = app.router?.stack || [];
  let mounted = false;
  function inspect(layer) {
    if (layer?.handle?.name === 'sanitizeErrorResponses') mounted = true;
    for (const child of layer?.handle?.stack || []) inspect(child);
  }
  for (const layer of stack) inspect(layer);
  assert.equal(mounted, true);
});

test('sanitized responses hide unexpected server errors while preserving 4xx details', () => {
  let body; const res = { statusCode: 500, json(value) { body = value; return this; } };
  sanitizeErrorResponses({}, res, () => {});
  res.json({ message: 'secret SQL text', error: 'database credentials' });
  assert.deepEqual(body, { message: 'An unexpected error occurred.', error: 'An unexpected error occurred.' });
  res.json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'secret SQL text' } });
  assert.deepEqual(body, { error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' } });
  res.statusCode = 400; res.json({ message: 'Invalid amount', error: 'Invalid amount' });
  assert.deepEqual(body, { message: 'Invalid amount', error: 'Invalid amount' });
});

function responseRecorder(statusCode = 200) {
  return {
    statusCode,
    status(value) { this.statusCode = value; return this; },
    json(value) { this.body = value; return this; },
  };
}

test('trusted registration validation retains HTTP 400 and VALIDATION_ERROR', async t => {
  const original = memberLifecycleService.registerMemberService;
  t.after(() => { memberLifecycleService.registerMemberService = original; });
  const err = markSafeApplicationError(Object.assign(new Error('paid_amount is invalid.'), {
    status: 400,
    statusCode: 400,
    code: 'VALIDATION_ERROR',
  }));
  memberLifecycleService.registerMemberService = async () => { throw err; };
  const controllerPath = require.resolve('../src/controllers/memberLifecycle.controller');
  delete require.cache[controllerPath];
  const controller = require(controllerPath);
  const res = responseRecorder();
  await controller.registerMember({ body: {} }, res);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body.error, {
    code: 'VALIDATION_ERROR',
    message: 'paid_amount is invalid.',
  });
});

test('trusted member status validation retains HTTP 400 and VALIDATION_ERROR', async t => {
  const originals = {
    profile: memberService.updateMemberProfileService,
    status: memberService.updateMemberStatusService,
  };
  t.after(() => {
    memberService.updateMemberProfileService = originals.profile;
    memberService.updateMemberStatusService = originals.status;
  });
  const profileErr = markSafeApplicationError(Object.assign(new Error('Invalid member status.'), {
    status: 400,
    statusCode: 400,
    code: 'VALIDATION_ERROR',
  }));
  const statusErr = markSafeApplicationError(Object.assign(new Error('Invalid status. Allowed values: active, inactive, blocked.'), {
    status: 400,
    statusCode: 400,
    code: 'VALIDATION_ERROR',
  }));
  memberService.updateMemberProfileService = async () => { throw profileErr; };
  memberService.updateMemberStatusService = async () => { throw statusErr; };
  const controllerPath = require.resolve('../src/controllers/member.controller');
  delete require.cache[controllerPath];
  const controller = require(controllerPath);

  for (const [method, expectedMessage] of [
    ['updateMemberProfile', 'Invalid member status.'],
    ['updateMemberStatus', 'Invalid status. Allowed values: active, inactive, blocked.'],
  ]) {
    const res = responseRecorder();
    await controller[method](method === 'updateMemberProfile'
      ? { params: { memberId: '2' }, body: { status: 'expired' } }
      : { params: { memberId: '2' }, body: { status: 'expired' } }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    assert.equal(res.body.error.message, expectedMessage);
  }
});

test('unmarked infrastructure codes are not exposed through modified controller paths', async t => {
  const originals = {
    register: memberLifecycleService.registerMemberService,
    profile: memberService.updateMemberProfileService,
    status: memberService.updateMemberStatusService,
  };
  t.after(() => {
    memberLifecycleService.registerMemberService = originals.register;
    memberService.updateMemberProfileService = originals.profile;
    memberService.updateMemberStatusService = originals.status;
  });

  for (const service of ['register', 'profile', 'status']) {
    const err = Object.assign(new Error('internal infrastructure detail'), {
      status: 400,
      statusCode: 400,
      code: 'ECONNREFUSED',
    });
    if (service === 'register') {
      memberLifecycleService.registerMemberService = async () => { throw err; };
      const path = require.resolve('../src/controllers/memberLifecycle.controller');
      delete require.cache[path];
      const controller = require(path);
      const res = responseRecorder();
      await controller.registerMember({ body: {} }, res);
      assert.equal(res.statusCode, 400);
      assert.equal(res.body.error, 'internal infrastructure detail');
      assert.equal(Object.hasOwn(res.body, 'ECONNREFUSED'), false);
    } else {
      memberService[service === 'profile' ? 'updateMemberProfileService' : 'updateMemberStatusService'] =
        async () => { throw err; };
      const path = require.resolve('../src/controllers/member.controller');
      delete require.cache[path];
      const controller = require(path);
      const res = responseRecorder();
      await controller[service === 'profile' ? 'updateMemberProfile' : 'updateMemberStatus'](
        { params: { memberId: '2' }, body: { status: 'active' } },
        res
      );
      assert.equal(res.statusCode, 400);
      assert.equal(res.body.error, 'internal infrastructure detail');
      assert.equal(JSON.stringify(res.body).includes('ECONNREFUSED'), false);
    }
  }
});
