'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const migration = require('../src/database/source-migrations/20261215010000-reconcile-promotion-columns');

test('promotion schema migration adds only columns missing from older schemas', async () => {
  const added = [];
  const queryInterface = {
    async describeTable() {
      return { description: {}, announced: {} };
    },
    async addColumn(table, name, definition) {
      added.push({ table, name, definition });
    },
  };

  await migration.up(queryInterface, { JSON: 'JSON', DATE: 'DATE' });

  assert.deepEqual(added, [
    { table: 'promotions', name: 'plan_benefits', definition: { type: 'JSON', allowNull: true } },
    { table: 'promotions', name: 'announced_at', definition: { type: 'DATE', allowNull: true } },
    { table: 'promotions', name: 'history', definition: { type: 'JSON', allowNull: true } },
  ]);
});
