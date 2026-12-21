"use strict";

const express = require("express");
const membershipSettingsController = require("../controllers/membershipSettings.controller");
const P = require("../constants/rbac/permissions");
const authenticate = require("../middleware/auth/authenticate");
const authorize = require("../middleware/auth/authorize");
const validator = require("../validators/membership-settings.validator");

const router = express.Router();

router.use(authenticate);
router.get(
  "/",
  authorize(...P.MEMBERSHIP_SETTINGS_READ),
  membershipSettingsController.get,
);
const updateSettings = [
  authorize(...P.MEMBERSHIP_SETTINGS_UPDATE),
  validator.validateUpdateRegistrationFee,
  membershipSettingsController.update,
];

router.put(
  "/",
  ...updateSettings,
);
router.patch(
  "/",
  ...updateSettings,
);

module.exports = router;
