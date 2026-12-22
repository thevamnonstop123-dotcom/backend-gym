'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const backendDirectory = path.join(__dirname, '..');
const proposalDir = path.join(backendDirectory, 'src/database/fresh-migration-proposal');
const preservedDir = path.join(backendDirectory, 'src/database/migrations');

test('Sequelize CLI uses the verified teammate-first fresh migration chain', () => {
  const sequelizerc = require(path.join(backendDirectory, '.sequelizerc'));
  assert.equal(sequelizerc['migrations-path'], proposalDir);
});

test('teammate-first chain contains exactly 55 ordered migrations', () => {
  const filenames = fs.readdirSync(proposalDir)
    .filter((filename) => filename.endsWith('.js'))
    .sort();
  const manifest = fs.readFileSync(
    path.join(proposalDir, 'SOURCE-MANIFEST.md'),
    'utf8'
  );
  const manifestNames = [...manifest.matchAll(/^\| `([^`]+\.js)` \|/gm)]
    .map((match) => match[1])
    .sort();

  assert.equal(filenames.length, 55);
  assert.deepEqual(filenames, manifestNames);
  assert.equal(filenames[0], '001-20261202000000-create-roles.js');
  assert.equal(filenames[54], '055-20261221041158-add-created-by-audit-to-payments.js');
});

test('first teammate-first migration rejects existing application tables', async () => {
  const firstMigration = require(path.join(proposalDir, '001-20261202000000-create-roles'));
  const calls = [];
  const queryInterface = {
    showAllTables: async () => ['SequelizeMeta', 'roles'],
    createTable: async (...args) => calls.push(args)
  };

  await assert.rejects(
    firstMigration.up(queryInterface, {}),
    /requires an empty fresh database/
  );
  assert.deepEqual(calls, []);
});

test('baseline and reconciliation files remain preserved outside the fresh chain', () => {
  const preserved = fs.readdirSync(preservedDir).filter((filename) => filename.endsWith('.js'));
  assert.ok(preserved.length >= 39);
  assert.ok(preserved.includes('20261223000004-reconcile-promotion-fields.js'));
});
