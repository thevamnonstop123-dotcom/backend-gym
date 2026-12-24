'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateUpdateRegistrationFee } = require('../src/validators/membership-settings.validator');
function validate(body) {
  const req = { body };
  let error;
  validateUpdateRegistrationFee(req, {}, (err) => { error = err; });
  return { req, error };
}
test('registration fee accepts the documented numeric and decimal string forms', () => {
  for (const value of [30000, '30000.00']) {
    const { req, error } = validate({ registration_fee: value });
    assert.equal(error, undefined);
    assert.equal(req.validated.body.registration_fee, '30000.00');
  }
});
test('registration fee rejects invalid amounts and ambiguous fields', () => {
  for (const body of [{ registration_fee: -1 }, { registration_fee: [1] }, { registration_fee: null }, { registration_fee: '1.001' }, { registration_fee: 1, registrationFee: 1 }, { registration_fee: 1, extra: true }]) {
    assert.ok(validate(body).error);
  }
});
