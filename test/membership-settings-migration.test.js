"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const migration = require("../src/database/migrations/20261216000000-create-membership-settings");

test("membership settings migration creates and seeds the global registration fee", async () => {
  const calls = [];
  const queryInterface = {
    async createTable(...args) {
      calls.push(["createTable", ...args]);
    },
    async addConstraint(...args) {
      calls.push(["addConstraint", ...args]);
    },
    async bulkInsert(...args) {
      calls.push(["bulkInsert", ...args]);
    },
    async dropTable(...args) {
      calls.push(["dropTable", ...args]);
    },
  };
  const Sequelize = {
    TINYINT: { UNSIGNED: "TINYINT UNSIGNED" },
    DECIMAL: (...args) => ({ type: "DECIMAL", args }),
    literal: (value) => value,
  };

  await migration.up(queryInterface, Sequelize);

  assert.equal(calls[0][0], "createTable");
  assert.equal(calls[0][1], "membership_settings");
  assert.equal(calls[0][2].registration_fee.defaultValue, "30000.00");
  assert.deepEqual(calls[1][2], {
    fields: ["registration_fee"],
    type: "check",
    name: "membership_settings_registration_fee_non_negative_check",
    where: "`registration_fee` >= 0",
  });
  assert.deepEqual(calls[2][2], {
    fields: ["id"], type: "check", name: "membership_settings_singleton_check",
    where: "`id` = 1",
  });
  assert.deepEqual(calls[3], [
    "bulkInsert",
    "membership_settings",
    [{ id: 1, registration_fee: "30000.00" }],
  ]);

  await assert.rejects(() => migration.down(queryInterface), /data-preserving rollback/);
  assert.equal(calls.some(([action]) => action === "dropTable"), false);
});
