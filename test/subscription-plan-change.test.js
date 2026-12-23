"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const models = require("../src/models");
// Existing payment workflow tests isolate notification delivery.
require("../src/services/notification.service").createEvent = async () => null;
const {
  changeSubscriptionPlanService,
} = require("../src/services/subscription.service");

test("subscription plan change excludes the selected plan registration fee", async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    subscriptionFindByPk: models.Subscription.findByPk,
    subscriptionMax: models.Subscription.max,
    subscriptionCreate: models.Subscription.create,
    memberMax: models.Member.max,
    paymentMax: models.Payment.max,
    paymentCreate: models.Payment.create,
    planFindByPk: models.MembershipPlan.findByPk,
  };
  const transaction = {
    LOCK: { UPDATE: "UPDATE" },
    async commit() {},
    async rollback() {},
  };
  let createdSubscription;
  let createdPayment;
  const currentSubscription = {
    subscription_id: 3,
    member_id: 4,
    async update(values) {
      Object.assign(this, values);
    },
  };

  models.sequelize.transaction = async () => transaction;
  models.Subscription.findByPk = async () => currentSubscription;
  models.Subscription.max = async () => 0;
  models.Subscription.create = async (values) => {
    createdSubscription = values;
    return { ...values, subscription_id: 5 };
  };
  models.Member.max = async () => 0;
  models.Payment.max = async () => 0;
  models.Payment.create = async (values) => {
    createdPayment = values;
    return { ...values, payment_id: 6 };
  };
  models.MembershipPlan.findByPk = async () => ({
    plan_id: 8,
    name: "Premium",
    duration_days: 30,
    price: "100.00",
    registration_fee: "999.00",
    status: "active",
  });

  try {
    await changeSubscriptionPlanService(3, { new_plan_id: 8 });

    assert.equal(createdSubscription.base_price_snapshot, 100);
    assert.equal(createdSubscription.registration_fee_snapshot, 0);
    assert.equal(createdPayment.base_amount_snapshot, 100);
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.Subscription.findByPk = originals.subscriptionFindByPk;
    models.Subscription.max = originals.subscriptionMax;
    models.Subscription.create = originals.subscriptionCreate;
    models.Member.max = originals.memberMax;
    models.Payment.max = originals.paymentMax;
    models.Payment.create = originals.paymentCreate;
    models.MembershipPlan.findByPk = originals.planFindByPk;
  }
});
