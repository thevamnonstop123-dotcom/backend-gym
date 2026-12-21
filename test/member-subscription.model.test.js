"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { Member, Subscription } = require("../src/models");

test("Member accepts the database field names used by registration", async () => {
  const member = Member.build({
    member_code: "MEM-2026-0001",
    full_name: "Test Member",
    phone: "09123456789",
    status: "active",
  });

  await member.validate();

  assert.equal(member.member_code, "MEM-2026-0001");
  assert.equal(member.full_name, "Test Member");
});

test("Subscription accepts the database field names used by registration", async () => {
  const subscription = Subscription.build({
    member_id: 1,
    plan_id: 1,
    subscription_code: "SUB-2026-0001",
    billing_provider: "manual",
    plan_name_snapshot: "Monthly",
    status: "active",
  });

  await subscription.validate();

  assert.equal(subscription.member_id, 1);
  assert.equal(subscription.plan_id, 1);
  assert.equal(subscription.subscription_code, "SUB-2026-0001");
});

test("Subscription persists only the four database status values", async () => {
  assert.deepEqual(Subscription.rawAttributes.status.type.values, [
    "active",
    "inactive",
    "cancel",
    "switched",
  ]);
});
