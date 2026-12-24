'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'offline', TEST_DB_NAME: 'offline_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'offline', DB_PASSWORD: '' });
test('imported Baka routers use authentication and authorize every route', () => {
  for (const name of ['member', 'memberLifecycle', 'dailyPass', 'promotion', 'subscription', 'payment', 'receipt']) {
    const router = require(`../src/routes/${name}.routes`);
    assert.ok(router.stack.some(layer => layer.name === 'authenticate'), `${name} must authenticate`);
    for (const layer of router.stack.filter(layer => layer.route)) {
      assert.ok(layer.route.stack.some(handler => handler.name === 'authorizeRequest'), `${name} ${layer.route.path} must authorize`);
      assert.notEqual(layer.route.path, '/stripe-sync');
    }
  }
});
test('imported Project11 routers resolve required authorization constants', () => {
  for (const name of ['gym-attendance', 'staff-attendance', 'class-schedule', 'class-booking', 'class-attendance']) assert.doesNotThrow(() => require(`../src/routes/${name}.routes`));
});

test('operation guards enforce role restrictions and cross-workflow checks without a database', async () => {
  function layer(routerName, method, path) {
    const router = require(`../src/routes/${routerName}.routes`);
    return router.stack.find(x => x.route?.path === path && x.route.methods[method]);
  }
  function invoke(fn, req) { return new Promise(resolve => fn(req, {}, error => resolve(error))); }
  for (const name of ['member', 'memberLifecycle', 'dailyPass', 'promotion', 'subscription', 'payment', 'receipt']) {
    const router = require(`../src/routes/${name}.routes`);
    const auth = router.stack.find(x => x.name === 'authenticate');
    const err = await invoke(auth.handle, { headers: {} });
    assert.equal(err.status, 401, `${name} anonymous`);
  }
  for (const [routerName, method, path, role, expected] of [
    ['member','get','/','Trainer',403], ['member','get','/','Accountant',null],
    ['memberLifecycle','post','/register','Accountant',403], ['memberLifecycle','post','/register','Receptionist',null],
    ['promotion','post','/','Receptionist',403], ['promotion','post','/','Admin',null],
    ['class-schedule','get','/','Trainer',403], ['class-schedule','get','/','Receptionist',null],
    ['staff-attendance','get','/','Receptionist',403], ['staff-attendance','get','/','Admin',null],
    ['class-booking','patch','/:id/cancel','Receptionist',null], ['class-booking','patch','/:id/cancel','Trainer',403]
  ]) {
    const guards = layer(routerName, method, path).route.stack.filter(x => x.name === 'authorizeRequest');
    assert.ok(guards.length, `${routerName} ${path} guard missing`);
    for (const guard of guards) {
      const err = await invoke(guard.handle, { user: { role: { name: role } } });
      assert.equal(err?.status ?? null, expected, `${routerName} ${path} ${role}`);
    }
  }
  const create = layer('payment','post','/').route.stack;
  const workflow = create.find(x => x.name === 'authorizePaymentWorkflow');
  assert.equal((await invoke(workflow.handle, { user: { role: { name: 'Accountant' } }, body: { payment_type: 'registration' } })).status, 403);
  assert.equal(await invoke(workflow.handle, { user: { role: { name: 'Accountant' } }, body: { payment_type: 'membership' } }), undefined);
});
