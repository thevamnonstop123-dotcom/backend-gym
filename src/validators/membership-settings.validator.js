"use strict";

const {
  decimal,
  objectBody,
  rejectUnsupportedFields,
  runValidation,
} = require("./plan.validation");

const REGISTRATION_FEE_FIELDS = new Set([
  "registration_fee",
  "registrationFee",
]);

function validateUpdateRegistrationFee(req, _res, next) {
  runValidation(req, next, () => {
    const body = objectBody(req.body);
    rejectUnsupportedFields(body, REGISTRATION_FEE_FIELDS);

    const hasSnakeCase = Object.hasOwn(body, "registration_fee");
    const hasCamelCase = Object.hasOwn(body, "registrationFee");
    if (hasSnakeCase === hasCamelCase) {
      throw new RangeError(
        "Provide registration_fee or registrationFee, but not both.",
      );
    }

    req.validated = {
      ...(req.validated || {}),
      body: {
        registration_fee: decimal(
          hasSnakeCase ? body.registration_fee : body.registrationFee,
          "Registration fee",
          { allowNumber: true },
        ),
      },
    };
  });
}

module.exports = { validateUpdateRegistrationFee };
