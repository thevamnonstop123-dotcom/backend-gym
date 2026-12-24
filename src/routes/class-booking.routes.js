
'use strict';

const express = require('express');
const router = express.Router();

const controller = require('../controllers/class-booking.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const PERMISSIONS = require('../constants/rbac/permissions');

router.use(authenticate);

// View all bookings
router.get(
  '/',
  authorize(...PERMISSIONS.BOOKING_READ),
  controller.list
);

// View booking details
router.get(
  '/:id',
  authorize(...PERMISSIONS.BOOKING_READ),
  controller.detail
);

// Create booking
router.post(
  '/',
  authorize(...PERMISSIONS.BOOKING_CREATE),
  controller.create
);

// Cancel booking
router.patch(
  '/:id/cancel',
  authorize(...PERMISSIONS.BOOKING_CANCEL),
  controller.cancel
);

module.exports = router;
