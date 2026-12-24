'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  createCreateEquipmentHandler,
  createDeleteEquipmentHandler,
  createGetEquipmentHandler,
  createListEquipmentHandler,
  createUpdateEquipmentHandler
} = require('../../src/controllers/equipment.controller');

function fakeResponse() {
  return {
    statusCode: null,
    body: undefined,
    ended: false,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
    end() { this.ended = true; return this; }
  };
}

test('handlers return the documented status codes and envelopes', async () => {
  const record = { equipmentId: 1, name: 'Bench' };

  let res = fakeResponse();
  await createListEquipmentHandler(async () => ({ equipment: [record], pagination: {} }))({ validated: { query: {} } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(Object.keys(res.body.data), ['equipment', 'pagination']);

  res = fakeResponse();
  await createGetEquipmentHandler(async () => record)({ validated: { params: { equipmentId: 1 } } }, res);
  assert.deepEqual(res.body, { data: { equipment: record } });

  res = fakeResponse();
  await createCreateEquipmentHandler(async () => record)({ validated: { body: {} } }, res);
  assert.equal(res.statusCode, 201);

  res = fakeResponse();
  await createUpdateEquipmentHandler(async () => record)({ validated: { params: { equipmentId: 1 }, body: {} } }, res);
  assert.equal(res.statusCode, 200);

  res = fakeResponse();
  await createDeleteEquipmentHandler(async () => undefined)({ validated: { params: { equipmentId: 1 } } }, res);
  assert.equal(res.statusCode, 204);
  assert.equal(res.ended, true);
});

test('service errors are forwarded to the error handler', async () => {
  const failure = new Error('nope');
  let forwarded;
  await createGetEquipmentHandler(async () => { throw failure; })(
    { validated: { params: { equipmentId: 1 } } },
    fakeResponse(),
    (error) => { forwarded = error; }
  );
  assert.equal(forwarded, failure);
});