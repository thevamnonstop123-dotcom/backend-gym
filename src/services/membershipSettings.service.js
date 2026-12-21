"use strict";

const { MembershipSettings } = require("../models");

const SETTINGS_ID = 1;
const DEFAULT_REGISTRATION_FEE = "30000.00";

function toResponse(settings) {
  return { registration_fee: Number(settings.registration_fee) };
}

async function findOrCreateSettings(options = {}) {
  const [settings] = await MembershipSettings.findOrCreate({
    ...options,
    where: { id: SETTINGS_ID },
    defaults: {
      id: SETTINGS_ID,
      registration_fee: DEFAULT_REGISTRATION_FEE,
    },
  });
  return settings;
}

async function getMembershipSettings(options) {
  const settings = await findOrCreateSettings(options);
  return toResponse(settings);
}

async function getRegistrationFee(options) {
  const settings = await findOrCreateSettings(options);
  return String(settings.registration_fee);
}

async function updateRegistrationFee(registrationFee) {
  const settings = await findOrCreateSettings();
  await settings.update({ registration_fee: registrationFee });
  return toResponse(settings);
}

module.exports = {
  getMembershipSettings,
  getRegistrationFee,
  updateRegistrationFee,
};
