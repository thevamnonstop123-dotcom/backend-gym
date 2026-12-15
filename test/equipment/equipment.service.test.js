'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { Op } = require('sequelize');
const {
  EquipmentNotFoundError,
  EquipmentReadUnavailableError,
  EquipmentUpdateUnavailableError,
  createEquipment,
  deleteEquipment,
  getEquipmentById,
  listEquipment,
  updateEquipment
} = require('../../src/services/equipment/equipment.service');

function row(overrides = {}) {
  return {
    equipmentId: '7', // BIGINT arrives as a string from mysql2
    name: 'Treadmill',
    quantity: 4,
    conditionStatus: 'Good',
    lastMaintenanceOn: '2026-11-01',
    nextMaintenanceOn: null,
    notes: null,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    ...overrides
  };
}

test('list builds search + condition filters, paginates, and returns numeric ids', async () => {
  let options;
  const models = {
    Equipment: {
      async findAndCountAll(received) {
        options = received;
        return { count: 23, rows: [row()] };
      }
    }
  };

  const result = await listEquipment(
    { search: '50%_off', condition: 'Good', page: 3, limit: 10 },
    { models }
  );

  assert.equal(result.equipment[0].equipmentId, 7);
  assert.deepEqual(result.pagination, { page: 3, limit: 10, total: 23, totalPages: 3 });
  assert.equal(options.offset, 20);
  assert.equal(options.limit, 10);
  const [conditionFilter, searchFilter] = options.where[Op.and];
  assert.deepEqual(conditionFilter, { conditionStatus: 'Good' });
  // LIKE wildcards in user input must be escaped, never interpreted.
  assert.equal(searchFilter[Op.or][0].name[Op.like], '%50\\%\\_off%');
});

test('list with no filters has no where clause and zero pages when empty', async () => {
  let options;
  const models = {
    Equipment: { async findAndCountAll(o) { options = o; return { count: 0, rows: [] }; } }
  };
  const result = await listEquipment({ search: null, condition: null, page: 1, limit: 10 }, { models });
  assert.equal(options.where, undefined);
  assert.equal(result.pagination.totalPages, 0);
});

test('database failures never leak details', async () => {
  const models = { Equipment: { async findAndCountAll() { throw new Error('SELECT secret FROM x'); } } };
  await assert.rejects(
    () => listEquipment({ page: 1, limit: 10 }, { models }),
    (error) => error instanceof EquipmentReadUnavailableError && !/secret/.test(error.message)
  );
});

test('get returns 404 error for a missing record', async () => {
  const models = { Equipment: { async findByPk() { return null; } } };
  await assert.rejects(() => getEquipmentById(99, { models }), EquipmentNotFoundError);
});

test('create returns the safe record', async () => {
  let reloaded = false;
  const models = {
    sequelize: { async transaction(callback) { return callback({}); } },
    Equipment: {
      async create(values) {
        return row({ ...values, async reload() { reloaded = true; } });
      }
    }
  };
  const created = await createEquipment({ name: 'Bench', quantity: 2, conditionStatus: 'Good' }, { models });
  assert.equal(created.name, 'Bench');
  assert.equal(created.equipmentId, 7);
  assert.equal(reloaded, true);
});

test('update applies values; missing record is 404; other failures are 500', async () => {
  const instance = row({ async update(values) { Object.assign(this, values); } });
  const found = { Equipment: { async findByPk() { return instance; } } };
  const updated = await updateEquipment(7, { name: 'Treadmill X', quantity: 5 }, { models: found });
  assert.equal(updated.name, 'Treadmill X');
  assert.equal(updated.quantity, 5);

  const missing = { Equipment: { async findByPk() { return null; } } };
  await assert.rejects(() => updateEquipment(1, {}, { models: missing }), EquipmentNotFoundError);

  const broken = { Equipment: { async findByPk() { throw new Error('boom'); } } };
  await assert.rejects(() => updateEquipment(1, {}, { models: broken }), EquipmentUpdateUnavailableError);
});

test('delete destroys the record; missing record is 404', async () => {
  let destroyed = false;
  const found = { Equipment: { async findByPk() { return { async destroy() { destroyed = true; } }; } } };
  await deleteEquipment(7, { models: found });
  assert.equal(destroyed, true);

  const missing = { Equipment: { async findByPk() { return null; } } };
  await assert.rejects(() => deleteEquipment(7, { models: missing }), EquipmentNotFoundError);
});