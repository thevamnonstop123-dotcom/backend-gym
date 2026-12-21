'use strict';

const express = require('express');
const P = require('../constants/rbac/permissions');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const stripeNotificationController = require('../controllers/stripe-notification.controller');

const router = express.Router();

router.get(
  '/notifications',
  authenticate,
  authorize(...P.NOTIFICATION_READ),
  stripeNotificationController.list
);

module.exports = router;
