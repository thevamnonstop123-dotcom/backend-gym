'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const validator = require('../../src/validators/promotion.validator');

function validate(body) {
  return new Promise((resolve, reject) => validator.validateCreatePromotion({ body }, {}, (error) => error ? reject(error) : resolve()));
}

test('promotion creation requires exactly one valid benefit and preserves decimal strings', async () => {
  await validate({ code: 'SAVE10', title: 'Save ten', benefitType: 'discount_percent', discountPercent: '10.5' });
  await validate({ code: 'MMK1000', title: 'Fixed', benefitType: 'discount_amount', discountAmount: '1000.00' });
  await validate({ code: 'DAYS3', title: 'Days', benefitType: 'bonus_days', bonusDays: 3 });
  for (const body of [
    { code: 'ZERO', title: 'Zero', benefitType: 'discount_percent', discountPercent: '0.00' },
    { code: 'TWO', title: 'Two', benefitType: 'discount_amount', discountAmount: '1.00', bonusDays: 1 },
    { code: 'BAD', title: 'Bad', benefitType: 'bonus_days', bonusDays: 0 }
  ]) await assert.rejects(() => validate(body), { code: 'VALIDATION_ERROR' });
});

test('promotion announcement is an explicit one-way action', async () => {
  const invoke = (body) => new Promise((resolve, reject) => validator.validatePromotionAnnouncement(
    { body }, {}, (error) => error ? reject(error) : resolve()
  ));
  await invoke({ announced: true });
  await invoke({});
  await invoke(undefined);
  await assert.rejects(() => invoke({ announced: false }), { code: 'VALIDATION_ERROR' });
});
