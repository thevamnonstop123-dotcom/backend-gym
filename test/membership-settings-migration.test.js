"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const migration = require("../src/database/migrations/010-create-membership-settings");
const { runMigration, tableDefinition } = require("./migration-test-utils");

test("membership settings migration creates and seeds the global registration fee", async () => {
  const calls = await runMigration(migration);
  const table = tableDefinition(calls, "membership_settings");
  assert.equal(table.registration_fee.defaultValue, "30000.00");
  const check = calls.find((call) => call.method === "addConstraint");
  assert.equal(check.args[1].name, "membership_settings_registration_fee_non_negative_check");
  assert.equal(check.args[1].where.sql, "`registration_fee` >= 0");
  assert.deepEqual(
    calls.find((call) => call.method === "bulkInsert").args,
    ["membership_settings", [{ id: 1, registration_fee: "30000.00" }]]
  );

  const dropped = [];
  await migration.down({
    async dropTable(...args) {
      dropped.push(args);
    }
  });
  assert.deepEqual(dropped, [["membership_settings"]]);
});
