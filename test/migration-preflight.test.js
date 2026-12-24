'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { runMigrationWithPreflight } = require('../src/scripts/migrate');
test('migration command refuses an incompatible database before invoking the CLI', async () => {
  let invoked = false, closed = false;
  const sequelize = { query: async () => [{charset:'utf8mb4',collation:'utf8mb4_0900_ai_ci'}], close: async () => {closed=true;} };
  await assert.rejects(runMigrationWithPreflight(sequelize, () => {invoked=true;}), /utf8mb4_general_ci/);
  assert.equal(invoked, false);
  assert.equal(closed, true);
});
test('migration command invokes the CLI only after a successful read-only preflight', async () => {
  const events=[];
  const sequelize = { query: async () => {events.push('query');return [{charset:'utf8mb4',collation:'utf8mb4_general_ci'}];}, close: async () => events.push('close') };
  const result=await runMigrationWithPreflight(sequelize, () => {events.push('cli');return 0;});
  assert.equal(result,0);
  assert.deepEqual(events,['query','close','cli']);
});

function createCommandHarness() {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const code = fs.readFileSync(require.resolve('../src/scripts/migrate'), 'utf8') + '\nmodule.exports.testMain = main;';
  const state = { resolved: [], checked: [], spawned: [] };
  class FakeSequelize {
    constructor(database, username, password, config) { this.config = config; }
    async close() {}
  }
  const fakeRequire = (name) => {
    if (name === 'node:child_process') return { spawnSync: (_exe, args) => { state.spawned.push(Array.from(args)); return {status:0}; } };
    if (name === 'sequelize') return { Sequelize: FakeSequelize };
    if (name === '../database/assert-database-collation') return { assertDatabaseCollation: async (db) => state.checked.push(db.config.environment) };
    if (name === '../config/env') return { getDatabaseConfig: (environment) => { state.resolved.push(environment); return {database:'db',username:'user',password:'',environment}; } };
    throw new Error(`Unexpected import ${name}`);
  };
  fakeRequire.resolve = () => '/cli';
  const mod = { exports: {} };
  vm.runInNewContext(code, { require: fakeRequire, module: mod, process: {execPath:'/node',env:{}}, console });
  return { state, main: mod.exports.testMain };
}

test('migration CLI receives one resolved environment matching the preflight', async () => {
  for (const [input, expected] of [[[], 'development'], [['--env','test'], 'test'], [['--env=test','--to','009-create-promotions.js','--debug'], 'test']]) {
    const { state, main } = createCommandHarness();
    assert.equal(await main(input), 0);
    assert.deepEqual(state.resolved, [expected]);
    assert.deepEqual(state.checked, [expected]);
    const args = state.spawned[0];
    assert.equal(args.filter(x => x === '--env' || x.startsWith('--env=')).length, 1);
    assert.equal(args[args.indexOf('--env') + 1], expected);
    if (input.includes('--to')) assert.deepEqual(args.slice(-3), ['--to','009-create-promotions.js','--debug']);
  }
});

test('migration CLI rejects ambiguous environment and alternate configuration flags', async () => {
  for (const input of [['--env','test','--env','test'], ['--env=test','--env','production'], ['--env'], ['--config','other.js'], ['--url=mysql://example'], ['--options-path','other.json']]) {
    const { state, main } = createCommandHarness();
    await assert.rejects(main(input));
    assert.equal(state.checked.length, 0);
    assert.equal(state.spawned.length, 0);
  }
});
