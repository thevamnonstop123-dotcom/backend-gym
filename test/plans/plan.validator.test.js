'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const membership = require('../../src/validators/membership-plan.validator');
const dailyPass = require('../../src/validators/daily-pass.validator');

function middlewareResult(middleware, req) {
  return new Promise((resolve, reject) => middleware(req, {}, (error) => error ? reject(error) : resolve(req.validated)));
}

function membershipCreate(body) {
  return middlewareResult(membership.validateCreateMembershipPlan, { body }).then((result) => result.body);
}

function dailyCreate(body) {
  return middlewareResult(dailyPass.validateCreateDailyPass, { body }).then((result) => result.body);
}

function membershipId(planId) {
  return middlewareResult(membership.validateMembershipPlanId, { params: { planId } }).then((result) => result.params.planId);
}

function dailyId(dailyPassId) {
  return middlewareResult(dailyPass.validateDailyPassId, { params: { dailyPassId } }).then((result) => result.params.dailyPassId);
}

test('membership-plan creation normalizes allowed input without converting monetary amounts or bigint identifiers', async () => {
  assert.deepEqual(await membershipCreate({
    name: '  Standard Plan  ', tier: '  Standard ', durationMonths: 12,
    price: '125000.5', registrationFee: '0', facilities: ['Gym', ' Sauna '], currency: 'MMK'
  }), {
    name: 'Standard Plan', tier: 'Standard', durationMonths: 12,
    price: '125000.50', registrationFee: '0.00', facilities: ['Gym', 'Sauna'], currency: 'MMK'
  });
  assert.equal(await membershipId('18446744073709551615'), '18446744073709551615');
});

test('daily-pass creation accepts only an approved tier and exact decimal string', async () => {
  assert.deepEqual(await dailyCreate({
    tier: 'standard', price: '999.9', currency: 'MMK', facilities: ['Gym']
  }), {
    tier: 'standard', price: '999.90', currency: 'MMK', facilities: ['Gym']
  });
  assert.equal(await dailyId('18446744073709551615'), '18446744073709551615');
});

test('plan validators reject mass assignment, numeric money, unsafe bigint values, and string booleans', async () => {
  await assert.rejects(() => membershipCreate({
    name: 'Plan', durationMonths: 1, price: 100, currency: 'MMK'
  }), { code: 'VALIDATION_ERROR' });
  await assert.rejects(() => membershipCreate({
    name: 'Plan', durationMonths: 1, price: '100.001', currency: 'MMK'
  }), { code: 'VALIDATION_ERROR' });
  await assert.rejects(() => dailyCreate({
    tier: 'vip', price: '100.00', currency: 'MMK'
  }), { code: 'VALIDATION_ERROR' });
  await assert.rejects(() => membershipId('18446744073709551616'), { code: 'VALIDATION_ERROR' });
  await assert.rejects(() => dailyId('9007199254740992.0'), { code: 'VALIDATION_ERROR' });

  await assert.rejects(
    () => middlewareResult(membership.validateMembershipPlanAnnouncement, { body: { announced: 'false' } }),
    { code: 'VALIDATION_ERROR' }
  );
});

test('membership-plan accepts one duration alias and strict nullable effective dates', async () => {
  const validated = await middlewareResult(membership.validateUpdateMembershipPlan, {
    body: { duration_months: 12, effective_from: null, effective_to: '2028-02-29', status: 'inactive' }
  });
  assert.deepEqual(validated.body, {
    durationMonths: 12, effectiveFrom: null, effectiveTo: '2028-02-29', status: 'inactive'
  });
  await assert.rejects(
    () => middlewareResult(membership.validateUpdateMembershipPlan, { body: { effectiveFrom: '2027-02-29' } }),
    { code: 'VALIDATION_ERROR' }
  );
  await assert.rejects(
    () => middlewareResult(membership.validateUpdateMembershipPlan, { body: { effectiveTo: '2027-02-30' } }),
    { code: 'VALIDATION_ERROR' }
  );
});


test('new plan transactions reject currencies other than MMK', async () => {
  await assert.rejects(() => membershipCreate({ name: 'Plan', durationMonths: 1, price: '10.00', currency: 'USD' }), { code: 'VALIDATION_ERROR' });
  await assert.rejects(() => dailyCreate({ tier: 'standard', price: '10.00', currency: 'USD' }), { code: 'VALIDATION_ERROR' });
});
