'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = '../../src/database/sample-seeders/';
const equipmentName = '20261210000001-seed-sample-equipment.js';
const expenseName = '20261213162827-seed-sample-expenses.js';

function setup({ equipment = 0, categories = 0, expenses = 0, user = true, fail = false, host = '127.0.0.1', database = 'gym_sample', connectedDatabase = database } = {}) {
  const state = { equipment, categories, expenses, inserted: [], rolledBack: false };
  const sequelize = {
    config: { host, database }, options: { dialect: 'mysql' },
    async transaction(callback) {
      const before = { ...state, inserted: [...state.inserted] };
      try { return await callback({}); } catch (error) { Object.assign(state, before, { rolledBack: true }); throw error; }
    },
    async query(sql) {
      if (sql.includes('DATABASE()')) return [[{ database: connectedDatabase }]];
      if (sql.includes('COUNT(*)') && sql.includes('`equipment`')) return [[{ total: state.equipment }]];
      if (sql.includes('COUNT(*)') && sql.includes('`expense_categories`')) return [[{ total: state.categories }]];
      if (sql.includes('COUNT(*)') && sql.includes('`expenses`')) return [[{ total: state.expenses }]];
      if (sql.includes('FROM `users`')) return [user ? [{ user_id: 7 }] : []];
      if (sql.includes('FROM `expense_categories`')) return [state.inserted.filter(x => x.table === 'expense_categories').flatMap(x => x.rows.map((r, i) => ({ category_id: i + 1, name: r.name })))];
      throw new Error(`Unexpected SQL: ${sql}`);
    }
  };
  const queryInterface = { sequelize, async bulkInsert(table, rows, options) {
    assert.ok(options?.transaction);
    state.inserted.push({ table, rows });
    if (table === 'equipment') state.equipment += rows.length;
    if (table === 'expense_categories') state.categories += rows.length;
    if (table === 'expenses') state.expenses += rows.length;
    if (fail && (table === 'equipment' || table === 'expenses')) throw new Error('insert failure');
  }, async bulkDelete() { throw new Error('must never delete'); } };
  return { state, queryInterface };
}

function env(t) {
  const keys = ['NODE_ENV', 'SAMPLE_SEED_DATABASE', 'SAMPLE_SEED_USER_ID'];
  const old = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  t.after(() => { for (const key of keys) { if (old[key] === undefined) delete process.env[key]; else process.env[key] = old[key]; } });
  process.env.NODE_ENV = 'test';
  process.env.SAMPLE_SEED_DATABASE = 'gym_sample';
  process.env.SAMPLE_SEED_USER_ID = '7';
}

test('standard seed directory excludes sample files', () => {
  const entries = fs.readdirSync(path.join(__dirname, '../../src/database/seeders'));
  assert.ok(!entries.includes(equipmentName) && !entries.includes(expenseName));
});

test('sample loaders reject unsafe environments and targets', async (t) => {
  env(t);
  const seeder = require(base + equipmentName);
  for (const [nodeEnv, host, database, confirmed] of [['production','127.0.0.1','gym_sample','gym_sample'], ['test','db.example','gym_sample','gym_sample'], ['test','localhost','important','important'], ['test','localhost','gym_sample','other'], ['unknown','localhost','gym_sample','gym_sample']]) {
    process.env.NODE_ENV = nodeEnv; process.env.SAMPLE_SEED_DATABASE = confirmed;
    await assert.rejects(seeder.up(setup({ host, database }).queryInterface));
  }
});

test('rejects a mismatched connected database and mismatched CLI environment', async (t) => {
  env(t);
  const seeder = require(base + equipmentName);
  await assert.rejects(seeder.up(setup({ connectedDatabase: 'other' }).queryInterface));
  const oldArgs = process.argv;
  t.after(() => { process.argv = oldArgs; });
  process.argv = ['node', '/node_modules/.bin/sequelize', 'db:seed:all', '--env', 'production'];
  await assert.rejects(seeder.up(setup().queryInterface));
});

test('insertion failure rolls back both seeders', async (t) => {
  env(t);
  for (const name of [equipmentName, expenseName]) {
    const db = setup({ fail: true });
    await assert.rejects(require(base + name).up(db.queryInterface), /insert failure/);
    assert.equal(db.state.rolledBack, true);
    assert.deepEqual(db.state.inserted, []);
  }
});

test('expense prerequisites must exist before any insert', async (t) => {
  env(t);
  for (const change of [{ user: false }, { categories: 1 }, { expenses: 1 }]) {
    const db = setup(change);
    await assert.rejects(require(base + expenseName).up(db.queryInterface));
    assert.deepEqual(db.state.inserted, []);
  }
  delete process.env.SAMPLE_SEED_USER_ID;
  const db = setup();
  await assert.rejects(require(base + expenseName).up(db.queryInterface));
  assert.deepEqual(db.state.inserted, []);
});

test('repeated runs preserve existing records without duplicate insertion', async (t) => {
  env(t);
  for (const name of [equipmentName, expenseName]) {
    const db = setup(); const seeder = require(base + name);
    await seeder.up(db.queryInterface);
    const inserted = db.state.inserted.length;
    await seeder.up(db.queryInterface);
    assert.equal(db.state.inserted.length, inserted);
  }
  const occupied = setup({ equipment: 1 });
  await require(base + equipmentName).up(occupied.queryInterface);
  assert.deepEqual(occupied.state.inserted, []);
});

test('rollback is explicitly rejected without deleting records', async () => {
  for (const name of [equipmentName, expenseName]) {
    await assert.rejects(require(base + name).down(setup().queryInterface), /rollback/i);
  }
});
