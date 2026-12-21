'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const models = require('../src/models');
const service = require('../src/services/historyAnalytics.service');

test('history analytics preserves DECIMAL strings and distinguishes missing legacy snapshots', async () => {
  const originals = {
    plans: models.MembershipPlan.findAll,
    passes: models.DailyPass.findAll,
    promos: models.Promotion.findAll,
    payments: models.Payment.findAll,
  };
  models.MembershipPlan.findAll = async () => [];
  models.DailyPass.findAll = async () => [];
  models.Promotion.findAll = async () => [];
  models.Payment.findAll = async () => [
    { payment_id: '1', currency: 'MMK', base_amount_snapshot: '90071992547409.91', discount_amount_snapshot: '0.01', paid_amount_snapshot: '90071992547409.90', paid_at: '2026-12-11' },
    { payment_id: '2', amount: '22.22', paid_at: '2026-12-11' },
  ];
  try {
    const result = await service.getOverview({ limit: 10 });
    assert.equal(result.summary.grossAmount, '90071992547409.91');
    assert.equal(result.summary.totalDiscount, '0.01');
    assert.equal(result.summary.netRevenue, '90071992547409.90');
    assert.equal(result.summary.historicalTransactionCount, 1);
    assert.equal(result.summary.missingHistoricalDataCount, 1);
    assert.equal(result.salesSnapshots[1].base_price_snapshot, null);
    assert.equal(result.salesSnapshots[1].final_amount_snapshot, null);
  } finally {
    models.MembershipPlan.findAll = originals.plans;
    models.DailyPass.findAll = originals.passes;
    models.Promotion.findAll = originals.promos;
    models.Payment.findAll = originals.payments;
  }
});

test('history analytics filters eligible payments before detail limiting and summarizes all matches', async () => {
  const originals = {
    plans: models.MembershipPlan.findAll,
    passes: models.DailyPass.findAll,
    promos: models.Promotion.findAll,
    payments: models.Payment.findAll,
  };
  let paymentQuery;
  models.MembershipPlan.findAll = async () => [];
  models.DailyPass.findAll = async () => [];
  models.Promotion.findAll = async () => [];
  models.Payment.findAll = async (query) => {
    paymentQuery = query;
    // Simulate MySQL: without a date predicate the newest non-matching row
    // wins the old query's limit; with it, older matching records are returned.
    if (!query.where?.paid_at) {
      return [{ payment_id: 'newest', paid_at: '2026-03-31', status: 'paid', base_amount_snapshot: '999.00', discount_amount_snapshot: '0.00', paid_amount_snapshot: '999.00' }];
    }
    return [
      { payment_id: 'old-1', paid_at: '2026-03-01', status: 'paid', currency: 'MMK', base_amount_snapshot: '10.00', discount_amount_snapshot: '1.00', paid_amount_snapshot: '9.00' },
      { payment_id: 'old-2', paid_at: '2026-03-02', status: 'paid', currency: 'MMK', base_amount_snapshot: '20.00', discount_amount_snapshot: '2.00', paid_amount_snapshot: '18.00' },
    ];
  };
  try {
    const result = await service.getOverview({ fromDate: '2026-03-01', toDate: '2026-03-02', limit: 1 });
    const dateOperator = Object.getOwnPropertySymbols(paymentQuery.where.paid_at)[0];
    assert.deepEqual(paymentQuery.where.paid_at[dateOperator], ['2026-03-01T00:00:00.000Z', '2026-03-02T23:59:59.999Z']);
    assert.equal(result.summary.grossAmount, '30.00');
    assert.equal(result.summary.totalDiscount, '3.00');
    assert.equal(result.summary.netRevenue, '27.00');
    assert.equal(result.salesSnapshots.length, 1);
    assert.equal(result.salesSnapshots[0].id, 'old-1');
  } finally {
    models.MembershipPlan.findAll = originals.plans;
    models.DailyPass.findAll = originals.passes;
    models.Promotion.findAll = originals.promos;
    models.Payment.findAll = originals.payments;
  }
});
