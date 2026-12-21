"use strict";

const membershipSettingsService = require("../services/membershipSettings.service");

const membershipSettingsController = {
  async get(req, res, next) {
    try {
      const data = await membershipSettingsService.getMembershipSettings();
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  },

  async update(req, res, next) {
    try {
      const data = await membershipSettingsService.updateRegistrationFee(
        req.validated.body.registration_fee,
      );
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = membershipSettingsController;
