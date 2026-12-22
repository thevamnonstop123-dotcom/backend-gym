'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
Object.assign(process.env, { NODE_ENV: 'test', DB_NAME: 'unused', TEST_DB_NAME: 'unused_test', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_USER: 'unused', DB_PASSWORD: '' });
const db = require('../src/models');
const service = require('../src/services/class-schedule.service');

test('class schedule rejects malformed IDs and filters', async () => {
  await assert.rejects(service.getById('3x'), (error) => error.status === 400);
  await assert.rejects(service.getAll({ trainerId: '' }), (error) => error.status === 400);
  await assert.rejects(service.getAll({ status: 'unknown' }), (error) => error.status === 400);
});

test('class schedule validates date order and trainer existence', async (t) => {
  const originalCreate = db.GymClass.create;
  const originalTrainerFind = db.Trainer.findOne;
  t.after(() => {
    db.GymClass.create = originalCreate;
    db.Trainer.findOne = originalTrainerFind;
  });
  db.Trainer.findOne = async () => ({ trainerId: 4, staff: { trainerId: 4 } });
  db.GymClass.create = async (payload) => payload;

  const created = await service.create({
    trainerId: 4,
    name: 'Yoga',
    startsAt: '2026-10-02T10:00:00Z',
    endsAt: '2026-10-02T11:00:00Z',
    capacity: 12
  }, 8);
  assert.equal(created.name, 'Yoga');
  assert.equal(created.capacity, 12);
  assert.equal(created.createdBy, 8);

  await assert.rejects(service.create({
    trainerId: 4,
    name: 'Yoga',
    startsAt: '2026-10-02T11:00:00Z',
    endsAt: '2026-10-02T10:00:00Z'
  }, 8), (error) => error.status === 400);
  await assert.rejects(service.create({
    trainerId: 4,
    name: 'Yoga',
    startsAt: 'not-a-date',
    endsAt: '2026-10-02T12:00:00Z'
  }, 8), (error) => error.status === 400);

  db.Trainer.findOne = async () => null;
  await assert.rejects(service.create({
    trainerId: 4,
    name: 'Yoga',
    startsAt: '2026-10-02T10:00:00Z',
    endsAt: '2026-10-02T11:00:00Z'
  }, 8), (error) => error.status === 404);
});

