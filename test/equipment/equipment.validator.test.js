'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  validateEquipmentBody,
  validateEquipmentId,
  validateListEquipment
} = require('../../src/validators/equipment.validator');

function run(validator, req) {
  return new Promise((resolve) => {
    validator(req, {}, (error) => resolve({ error, req }));
  });
}

const validBody = {
  name: '  Treadmill ',
  quantity: 4,
  conditionStatus: 'Good',
  lastMaintenanceOn: '2026-11-01',
  nextMaintenanceOn: '2027-02-01',
  notes: ' left row '
};

test('accepts a valid body and normalizes text', async () => {
  const { error, req } = await run(validateEquipmentBody, { body: validBody });
  assert.equal(error, undefined);
  assert.deepEqual(req.validated.body, {
    name: 'Treadmill',
    quantity: 4,
    conditionStatus: 'Good',
    lastMaintenanceOn: '2026-11-01',
    nextMaintenanceOn: '2027-02-01',
    notes: 'left row'
  });
});

test('dates and notes are optional', async () => {
  const { error, req } = await run(validateEquipmentBody, {
    body: { name: 'Bench', quantity: 0, conditionStatus: 'OutOfService' }
  });
  assert.equal(error, undefined);
  assert.equal(req.validated.body.lastMaintenanceOn, null);
  assert.equal(req.validated.body.nextMaintenanceOn, null);
  assert.equal(req.validated.body.notes, null);
});

for (const [label, patch] of [
  ['missing name', { name: undefined }],
  ['blank name', { name: '   ' }],
  ['name over 120 characters', { name: 'x'.repeat(121) }],
  ['negative quantity', { quantity: -1 }],
  ['decimal quantity', { quantity: 1.5 }],
  ['string quantity', { quantity: '3' }],
  ['unknown condition', { conditionStatus: 'Broken' }],
  ['bad date format', { lastMaintenanceOn: '01/11/2026' }],
  ['impossible calendar date', { lastMaintenanceOn: '2026-02-30' }],
  ['next before last', { lastMaintenanceOn: '2026-11-01', nextMaintenanceOn: '2026-10-31' }],
  ['unsupported field', { equipmentId: 9 }]
]) {
  test(`rejects ${label} with 400 VALIDATION_ERROR`, async () => {
    const { error } = await run(validateEquipmentBody, { body: { ...validBody, ...patch } });
    assert.equal(error.status, 400);
    assert.equal(error.code, 'VALIDATION_ERROR');
  });
}

test('rejects a non-object body', async () => {
  for (const body of [undefined, null, [], 'text']) {
    const { error } = await run(validateEquipmentBody, { body });
    assert.equal(error.status, 400);
  }
});

test('same-day maintenance dates are allowed', async () => {
  const { error } = await run(validateEquipmentBody, {
    body: { ...validBody, lastMaintenanceOn: '2026-11-01', nextMaintenanceOn: '2026-11-01' }
  });
  assert.equal(error, undefined);
});

test('equipment id must be a positive integer', async () => {
  const ok = await run(validateEquipmentId, { params: { equipmentId: '12' } });
  assert.equal(ok.req.validated.params.equipmentId, 12);
  for (const equipmentId of ['0', '-1', 'abc', '1.5', '1; DROP TABLE equipment']) {
    const { error } = await run(validateEquipmentId, { params: { equipmentId } });
    assert.equal(error.status, 400);
  }
});

test('list query defaults and filters', async () => {
  const defaults = await run(validateListEquipment, { query: {} });
  assert.deepEqual(defaults.req.validated.query, { search: null, condition: null, page: 1, limit: 10 });

  const filtered = await run(validateListEquipment, {
    query: { search: ' tread ', condition: 'NeedsRepair', page: '2', limit: '25' }
  });
  assert.deepEqual(filtered.req.validated.query, {
    search: 'tread', condition: 'NeedsRepair', page: 2, limit: 25
  });
});

test('list query rejects bad values', async () => {
  for (const query of [{ condition: 'Nope' }, { page: '0' }, { limit: '101' }, { foo: 'bar' }]) {
    const { error } = await run(validateListEquipment, { query });
    assert.equal(error.status, 400);
  }
});