'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const models = require('../src/models');
const { checkoutDailyPassService } = require('../src/services/payment.service');
const { listDailyPassesService } = require('../src/services/dailyPass.service');
const {
  expireDailyPassGuests,
  toDateOnly,
} = require('../src/services/guest-status.service');

function addDays(dateOnly, days) {
  const date = new Date(`${dateOnly}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

test('daily pass checkout requires full payment and grants promotion bonus days', async (t) => {
  const originals = {
    transaction: models.sequelize.transaction,
    dailyPassFindByPk: models.DailyPass.findByPk,
    promotionFindOne: models.Promotion.findOne,
    guestFindOne: models.Guest.findOne,
    guestCreate: models.Guest.create,
    guestUpdate: models.Guest.update,
    paymentMax: models.Payment.max,
    paymentCreate: models.Payment.create,
    paymentFindAll: models.Payment.findAll,
  };
  let createdGuest;
  let createdPayment;
  let guestFindCalls = 0;
  let paymentCreateCalls = 0;
  let rolledBack = false;
  models.sequelize.transaction = async () => ({
    LOCK: { UPDATE: 'UPDATE' },
    async commit() {},
    async rollback() { rolledBack = true; },
  });
  models.DailyPass.findByPk = async () => ({
    daily_pass_id: 7,
    tier: 'standard',
    price: '100.00',
    status: 'active',
    announced: 1,
  });
  models.Promotion.findOne = async () => ({
    promotion_id: 3,
    code: 'BONUS2',
    status: 'active', applicable_to: 'daily_pass',
    benefit_type: 'bonus_days',
    bonus_days: 2,
    async increment() {},
  });
  models.Guest.findOne = async () => {
    guestFindCalls += 1;
    return null;
  };
  models.Guest.create = async (values) => {
    createdGuest = { guestId: 9, ...values };
    return {
      ...createdGuest,
      toJSON() { return { ...createdGuest }; },
    };
  };
  models.Payment.max = async () => 0;
  models.Payment.create = async (values) => {
    paymentCreateCalls += 1;
    createdPayment = { paymentId: 1, ...values };
    return {
      ...createdPayment,
      toJSON() { return { ...createdPayment }; },
    };
  };

  try {
    await t.test('adds the base day plus the promotion bonus days', async () => {
      const today = toDateOnly();
      const result = await checkoutDailyPassService({
        guest_name: 'Daily Guest',
        guest_phone: '09123456789',
        plan_id: 7,
        promo_code: 'BONUS2',
        paid_amount: '100.00',
        mobileProvider: 'WavePay',
        visit_date: today,
      });

      assert.equal(createdGuest.status, 'active');
      assert.equal(createdGuest.activeUntil, addDays(today, 2));
      assert.equal(result.guest.activeUntil, addDays(today, 2));
      assert.equal(result.payment.status, 'paid');
      assert.equal(result.payment.guest_status, 'active');
      assert.equal(createdPayment.mobile_provider, 'WavePay');
    });

    await t.test('rejects an expired promotion before creating a payment', async () => {
      const original = models.Promotion.findOne;
      models.Promotion.findOne = async () => ({ code: 'EXPIRED', status: 'active', end_date: '2000-01-01' });
      try {
        await assert.rejects(checkoutDailyPassService({ guest_name: 'Guest', guest_phone: '09123456789', plan_id: 7, promo_code: 'EXPIRED', paid_amount: '100.00' }), { statusCode: 400 });
      } finally { models.Promotion.findOne = original; }
    });

    await t.test('rejects partial payment without creating a guest or payment', async () => {
      const priorGuestFindCalls = guestFindCalls;
      const priorPaymentCreateCalls = paymentCreateCalls;
      await assert.rejects(
        checkoutDailyPassService({
          guest_name: 'Another Guest',
          guest_phone: '09987654321',
          plan_id: 7,
          paid_amount: '50.00',
        }),
        (err) => err.statusCode === 400 && /paid in full/.test(err.message),
      );
      assert.equal(guestFindCalls, priorGuestFindCalls);
      assert.equal(paymentCreateCalls, priorPaymentCreateCalls);
      assert.equal(rolledBack, true);
    });

    await t.test('expires only active daily-pass guest statuses after their end date', async () => {
      let updateCall;
      models.Guest.update = async (...args) => {
        updateCall = args;
        return [1];
      };
      await expireDailyPassGuests('2026-12-15');

      assert.deepEqual(updateCall[0], { status: 'inactive' });
      assert.equal(updateCall[1].where.status, 'active');
      assert.deepEqual(updateCall[1].where.activeUntil, {
        [Object.getOwnPropertySymbols(updateCall[1].where.activeUntil)[0]]: '2026-12-15',
      });
      assert.equal(typeof updateCall[1].where.guestType, 'object');
    });

    await t.test('returns guest access status separately from payment status', async () => {
      models.Guest.update = async () => [0];
      models.Payment.findAll = async () => [{
        get: () => ({
          payment_id: 12,
          status: 'paid',
          created_at: new Date(),
          guest: {
            guestId: 9,
            fullName: 'Daily Guest',
            status: 'inactive',
            activeUntil: '2026-12-13',
          },
          dailyPass: null,
        }),
      }];

      const [record] = await listDailyPassesService();
      assert.equal(record.status, 'inactive');
      assert.equal(record.guest_status, 'inactive');
      assert.equal(record.payment_status, 'paid');
    });
  } finally {
    models.sequelize.transaction = originals.transaction;
    models.DailyPass.findByPk = originals.dailyPassFindByPk;
    models.Promotion.findOne = originals.promotionFindOne;
    models.Guest.findOne = originals.guestFindOne;
    models.Guest.create = originals.guestCreate;
    models.Guest.update = originals.guestUpdate;
    models.Payment.max = originals.paymentMax;
    models.Payment.create = originals.paymentCreate;
    models.Payment.findAll = originals.paymentFindAll;
  }
});
