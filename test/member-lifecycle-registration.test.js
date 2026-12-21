"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const models = require("../src/models");
const {
  registerMemberService,
  switchMemberPlanService,
} = require("../src/services/memberLifecycle.service");

test("registration starts at registration and covers 30 inclusive dates per plan month", async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    memberMax: models.Member.max,
    memberFindOne: models.Member.findOne,
    subscriptionFindOne: models.Subscription.findOne,
    memberCreate: models.Member.create,
    subscriptionMax: models.Subscription.max,
    subscriptionCreate: models.Subscription.create,
    paymentMax: models.Payment.max,
    paymentCreate: models.Payment.create,
    planFindByPk: models.MembershipPlan.findByPk,
    membershipSettingsFindOrCreate: models.MembershipSettings.findOrCreate,
    promotionFindOne: models.Promotion.findOne,
    promotionIncrement: models.Promotion.increment,
  };
  const transaction = {
    LOCK: { UPDATE: "UPDATE" },
    async commit() {},
    async rollback() {},
  };
  let createdSubscription;
  let createdPayment;
  let promotionIncremented = false;

  models.sequelize.transaction = async () => transaction;
  models.Member.max = async () => 0;
  models.Member.findOne = async () => null;
  models.Subscription.findOne = async () => null;
  models.Member.create = async (values) => ({ ...values, member_id: 1 });
  models.Subscription.max = async () => 0;
  models.Subscription.create = async (values) => {
    createdSubscription = values;
    return { ...values, subscription_id: 1 };
  };
  models.Payment.max = async () => 0;
  models.Payment.create = async (values) => {
    createdPayment = values;
    return { ...values, payment_id: 1 };
  };
  models.MembershipPlan.findByPk = async () => ({
    plan_id: 7,
    name: "Monthly",
    duration_months: 1,
    price: "100.00",
    registration_fee: "0.00",
    status: "active",
  });
  models.MembershipSettings.findOrCreate = async (options) => {
    assert.equal(options.where.id, 1);
    assert.equal(options.defaults.registration_fee, "30000.00");
    assert.equal(options.transaction, transaction);
    assert.equal(options.lock, transaction.LOCK.UPDATE);
    return [{ registration_fee: "20.00" }, false];
  };
  models.Promotion.findOne = async (query) => {
    assert.equal(query.lock, transaction.LOCK.UPDATE);
    return {
      promotion_id: 12,
      code: "TENOFF",
      status: "active",
      benefit_type: "discount_percent",
      discount_percent: "10.00",
      max_uses: 10,
      used_count: 1,
      async increment() {
        promotionIncremented = true;
      },
    };
  };
  models.Promotion.increment = async () => {
    throw new Error("Instance increment should be called instead.");
  };

  try {
    const before = Date.now();
    const result = await registerMemberService({
      full_name: "Test Member",
      phone: "09123456789",
      plan_id: 7,
      register_fee: 0,
      promo_code: "TENOFF",
      start_date: "2020-01-01",
      payment_status: "partial",
    });
    const after = Date.now();

    assert.ok(createdSubscription.start_date.getTime() >= before);
    assert.ok(createdSubscription.start_date.getTime() <= after);
    assert.equal(
      createdSubscription.end_date.getTime() - createdSubscription.start_date.getTime(),
      29 * 24 * 60 * 60 * 1000
    );
    assert.equal(createdSubscription.last_paid_date, new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Yangon",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(createdSubscription.start_date));
    assert.equal(createdSubscription.promotion_id, 12);
    assert.equal(createdSubscription.base_price_snapshot, 100);
    assert.equal(createdSubscription.registration_fee_snapshot, 20);
    assert.equal(createdSubscription.promo_code_snapshot, "TENOFF");
    assert.equal(createdSubscription.discount_amount_snapshot, 10);
    assert.equal(createdSubscription.final_amount_snapshot, 110);
    assert.equal(createdSubscription.bonus_days, 0);
    assert.equal(createdPayment.amount, 110);
    assert.equal(createdPayment.status, "paid");
    assert.equal(promotionIncremented, true);
    assert.equal(result.subscription.subscription_id, 1);
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.Member.max = originals.memberMax;
    models.Member.findOne = originals.memberFindOne;
    models.Subscription.findOne = originals.subscriptionFindOne;
    models.Member.create = originals.memberCreate;
    models.Subscription.max = originals.subscriptionMax;
    models.Subscription.create = originals.subscriptionCreate;
    models.Payment.max = originals.paymentMax;
    models.Payment.create = originals.paymentCreate;
    models.MembershipPlan.findByPk = originals.planFindByPk;
    models.MembershipSettings.findOrCreate = originals.membershipSettingsFindOrCreate;
    models.Promotion.findOne = originals.promotionFindOne;
    models.Promotion.increment = originals.promotionIncrement;
  }
});

test("partial registration records payment and defers member and subscription creation", async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    memberMax: models.Member.max,
    memberCreate: models.Member.create,
    subscriptionMax: models.Subscription.max,
    subscriptionCreate: models.Subscription.create,
    paymentMax: models.Payment.max,
    paymentCreate: models.Payment.create,
    planFindByPk: models.MembershipPlan.findByPk,
    membershipSettingsFindOrCreate: models.MembershipSettings.findOrCreate,
  };
  const transaction = {
    LOCK: { UPDATE: "UPDATE" },
    async commit() {},
    async rollback() {},
  };
  let createdPayment;
  let memberCreateCount = 0;
  let subscriptionCreateCount = 0;

  models.sequelize.transaction = async () => transaction;
  models.Member.max = async () => 0;
  models.Member.create = async () => {
    memberCreateCount += 1;
    throw new Error("Member must wait until the balance is fully paid.");
  };
  models.Subscription.max = async () => 0;
  models.Subscription.create = async () => {
    subscriptionCreateCount += 1;
    throw new Error("Subscription must wait until the balance is fully paid.");
  };
  models.Payment.max = async () => 0;
  models.Payment.create = async (values) => {
    createdPayment = values;
    return { ...values, payment_id: 1 };
  };
  models.MembershipPlan.findByPk = async () => ({
    plan_id: 7,
    name: "Monthly",
    duration_months: 1,
    price: "100.00",
    registration_fee: "0.00",
    status: "active",
  });
  let configuredRegistrationFee = "25.00";
  models.MembershipSettings.findOrCreate = async (options) => {
    assert.equal(options.where.id, 1);
    assert.equal(options.defaults.registration_fee, "30000.00");
    assert.equal(options.transaction, transaction);
    assert.equal(options.lock, transaction.LOCK.UPDATE);
    return [{ registration_fee: configuredRegistrationFee }, false];
  };

  try {
    const result = await registerMemberService({
      full_name: "Test Member",
      phone: "09123456789",
      plan_id: 7,
      register_fee: 0,
      paid_amount: 40,
      start_date: '2099-01-01',
    });
    configuredRegistrationFee = "80.00";

    assert.equal(result.member, null);
    assert.equal(result.subscription, null);
    assert.equal(createdPayment.payment_type, "registration");
    assert.equal(createdPayment.member_id, null);
    assert.equal(createdPayment.subscription_id, null);
    assert.equal(createdPayment.amount, 40);
    assert.equal(createdPayment.remaining_amount, 85);
    assert.equal(createdPayment.status, "partial");
    const pendingRegistration = JSON.parse(
      createdPayment.pending_registration_data,
    );
    assert.equal(pendingRegistration.plan_id, 7);
    assert.equal(pendingRegistration.start_date, '2098-12-31T17:30:00.000Z');
    assert.equal(pendingRegistration.registration_fee_snapshot, 25);
    assert.equal(pendingRegistration.final_amount_snapshot, 125);
    assert.equal(result.payment.payment_id, 1);
    assert.equal(memberCreateCount, 0);
    assert.equal(subscriptionCreateCount, 0);
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.Member.max = originals.memberMax;
    models.Member.create = originals.memberCreate;
    models.Subscription.max = originals.subscriptionMax;
    models.Subscription.create = originals.subscriptionCreate;
    models.Payment.max = originals.paymentMax;
    models.Payment.create = originals.paymentCreate;
    models.MembershipPlan.findByPk = originals.planFindByPk;
    models.MembershipSettings.findOrCreate = originals.membershipSettingsFindOrCreate;
  }
});

test("plan changes charge no registration fee from the selected plan", async () => {
  const originals = {
    transaction: models.sequelize.transaction,
    memberFindByPk: models.Member.findByPk,
    memberMax: models.Member.max,
    subscriptionFindOne: models.Subscription.findOne,
    subscriptionMax: models.Subscription.max,
    subscriptionCreate: models.Subscription.create,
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

  models.sequelize.transaction = async () => transaction;
  models.Member.findByPk = async () => ({ member_id: 3, async update(values) { Object.assign(this, values); } });
  models.Member.max = async () => 0;
  models.Subscription.findOne = async () => null;
  models.Subscription.max = async () => 0;
  models.Subscription.create = async (values) => {
    createdSubscription = values;
    return { ...values, subscription_id: 4 };
  };
  models.Payment.max = async () => 0;
  models.Payment.create = async (values) => {
    createdPayment = values;
    return { ...values, payment_id: 5 };
  };
  models.MembershipPlan.findByPk = async () => ({
    plan_id: 7,
    name: "Monthly",
    duration_months: 1,
    price: "100.00",
    registration_fee: "999.00",
    status: "active",
  });

  try {
    await switchMemberPlanService(3, { new_plan_id: 7 });

    assert.equal(createdSubscription.registration_fee_snapshot, 0);
    assert.equal(createdSubscription.final_amount_snapshot, 100);
    assert.equal(createdPayment.base_amount_snapshot, 100);
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.Member.findByPk = originals.memberFindByPk;
    models.Member.max = originals.memberMax;
    models.Subscription.findOne = originals.subscriptionFindOne;
    models.Subscription.max = originals.subscriptionMax;
    models.Subscription.create = originals.subscriptionCreate;
    models.Payment.max = originals.paymentMax;
    models.Payment.create = originals.paymentCreate;
    models.MembershipPlan.findByPk = originals.planFindByPk;
  }
});

test("settling a pending registration copies its saved plan and promotion snapshots", async () => {
  const { settlePartialPaymentService } = require("../src/services/payment.service");
  const originals = {
    transaction: models.sequelize.transaction,
    paymentFindByPk: models.Payment.findByPk,
    paymentFindOne: models.Payment.findOne,
    paymentMax: models.Payment.max,
    paymentCreate: models.Payment.create,
    memberCreate: models.Member.create,
    memberFindOne: models.Member.findOne,
    memberMax: models.Member.max,
    subscriptionCreate: models.Subscription.create,
    subscriptionFindOne: models.Subscription.findOne,
    subscriptionMax: models.Subscription.max,
    planFindByPk: models.MembershipPlan.findByPk,
  };
  const transaction = {
    LOCK: { UPDATE: "UPDATE" },
    async commit() {},
    async rollback() {},
  };
  const pendingRegistration = {
    full_name: "Test Member",
    phone: "09123456789",
    plan_id: 7,
    promotion_id: 12,
    billing_provider: "manual",
    plan_name_snapshot: "Original Monthly",
    duration_months_snapshot: 1,
    duration_days_snapshot: 30,
    base_price_snapshot: 100,
    registration_fee_snapshot: 20,
    discount_amount_snapshot: 5,
    bonus_days_snapshot: 2,
    final_amount_snapshot: 115,
    promo_code_snapshot: "TENOFF",
    start_date: "2026-12-15T02:00:00.000Z",
    end_date: "2027-01-19T02:00:00.000Z",
  };
  let latestSettlement = null;
  let nextPaymentId = 1;
  let memberCreateCount = 0;
  let subscriptionCreateCount = 0;
  const settlementRows = [];
  const originalPayment = {
    payment_id: 1,
    receipt_no: "REG-2026-0001",
    payment_type: "registration",
    amount: "50.00",
    paid_amount_snapshot: "50.00",
    remaining_amount: "50.00",
    base_amount_snapshot: "120.00",
    promo_code_snapshot: "TENOFF",
    pending_registration_data: pendingRegistration,
    currency: "MMK",
    async update(values) {
      Object.assign(this, values);
    },
  };
  let createdSubscription;

  models.sequelize.transaction = async () => transaction;
  models.Payment.findByPk = async () => originalPayment;
  models.Payment.findOne = async () => latestSettlement;
  models.Payment.max = async () => nextPaymentId;
  models.Payment.create = async (values) => {
    const settlement = { ...values, payment_id: ++nextPaymentId };
    settlementRows.push(settlement);
    latestSettlement = settlement;
    return settlement;
  };
  models.Member.findOne = async () => null;
  models.Member.create = async (values) => {
    memberCreateCount += 1;
    return { ...values, member_id: 3 };
  };
  models.Member.max = async () => 0;
  models.Subscription.max = async () => 0;
  models.Subscription.findOne = async () => null;
  models.Subscription.create = async (values) => {
    subscriptionCreateCount += 1;
    createdSubscription = values;
    return { ...values, subscription_id: 4 };
  };
  models.MembershipPlan.findByPk = async () => ({
    plan_id: 7,
    name: "Changed Plan Name",
    duration_months: 12,
    price: "999.00",
  });

  try {
    const firstSettlement = await settlePartialPaymentService(1, {
      settle_amount: 20,
    });

    assert.equal(firstSettlement.settlement_payment.status, "partial");
    assert.equal(firstSettlement.settlement_payment.amount, 20);
    assert.match(firstSettlement.settlement_payment.receipt_no, /^REG-/);
    assert.equal(firstSettlement.original_payment.remaining_amount, 30);
    assert.equal(firstSettlement.original_payment.status, "partial");
    assert.equal(memberCreateCount, 0);
    assert.equal(subscriptionCreateCount, 0);
    assert.ok(originalPayment.pending_registration_data);

    const beforeFinal = Date.now();
    const finalSettlement = await settlePartialPaymentService(1, {
      settle_amount: 30,
    });

    assert.equal(createdSubscription.plan_name_snapshot, "Original Monthly");
    assert.equal(createdSubscription.duration_months_snapshot, 1);
    assert.equal(createdSubscription.base_price_snapshot, 100);
    assert.equal(createdSubscription.registration_fee_snapshot, 20);
    assert.equal(createdSubscription.promo_code_snapshot, "TENOFF");
    assert.equal(createdSubscription.promotion_id, 12);
    assert.equal(createdSubscription.discount_amount_snapshot, 5);
    assert.equal(createdSubscription.final_amount_snapshot, 115);
    assert.equal(createdSubscription.bonus_days, 2);
    assert.ok(createdSubscription.start_date.getTime() >= beforeFinal);
    assert.ok(createdSubscription.start_date.getTime() <= Date.now());
    assert.equal(createdSubscription.end_date.getTime() - createdSubscription.start_date.getTime(), 31 * 86400000);
    assert.equal(finalSettlement.settlement_payment.status, "paid");
    assert.equal(finalSettlement.settlement_payment.amount, 30);
    assert.match(finalSettlement.settlement_payment.receipt_no, /^REG-/);
    assert.equal(finalSettlement.original_payment.remaining_amount, 0);
    assert.equal(finalSettlement.original_payment.status, "paid");
    assert.equal(finalSettlement.original_payment.member_id, 3);
    assert.equal(finalSettlement.original_payment.subscription_id, 4);
    assert.equal(finalSettlement.original_payment.pending_registration_data, null);
    assert.equal(memberCreateCount, 1);
    assert.equal(subscriptionCreateCount, 1);
    assert.equal(settlementRows.length, 2);
    assert.equal(settlementRows[0].settled_from_payment_id, 1);
    assert.equal(settlementRows[1].settled_from_payment_id, 1);
    await assert.rejects(() => settlePartialPaymentService(1, { settle_amount: 1 }), { statusCode: 400 });
    assert.equal(subscriptionCreateCount, 1);
    assert.equal(settlementRows.length, 2);

    originalPayment.member_id = null;
    originalPayment.subscription_id = null;
    originalPayment.remaining_amount = '50.00';
    originalPayment.paid_amount_snapshot = '50.00';
    originalPayment.status = 'partial';
    originalPayment.pending_registration_data = { ...pendingRegistration, start_date: '2099-01-01' };
    latestSettlement = null;
    await settlePartialPaymentService(1, { settle_amount: 50 });
    assert.equal(createdSubscription.status, 'active');
    assert.equal(createdSubscription.start_date.toISOString(), '2098-12-31T17:30:00.000Z');
    assert.equal(createdSubscription.end_date.getTime() - createdSubscription.start_date.getTime(), 31 * 86400000);
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.Payment.findByPk = originals.paymentFindByPk;
    models.Payment.findOne = originals.paymentFindOne;
    models.Payment.max = originals.paymentMax;
    models.Subscription.create = originals.subscriptionCreate;
    models.Subscription.findOne = originals.subscriptionFindOne;
    models.Payment.create = originals.paymentCreate;
    models.Member.create = originals.memberCreate;
    models.Member.findOne = originals.memberFindOne;
    models.Member.max = originals.memberMax;
    models.MembershipPlan.findByPk = originals.planFindByPk;
    models.Subscription.max = originals.subscriptionMax;
  }
});
