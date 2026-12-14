'use strict';

const express = require('express');
const router = express.Router();
const membershipPlanController = require('../controllers/membershipPlan.controller');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const {
  MEMBERSHIP_PLAN_CREATE,
  MEMBERSHIP_PLAN_UPDATE,
} = require('../constants/rbac/permissions');

router.get('/', membershipPlanController.list);
router.get('/:id', membershipPlanController.detail);

router.post(
  '/',
  authenticate,
  authorize(...MEMBERSHIP_PLAN_CREATE),
  membershipPlanController.create
);
router.patch(
  '/:id',
  authenticate,
  authorize(...MEMBERSHIP_PLAN_UPDATE),
  membershipPlanController.update
);
router.put(
  '/:id',
  authenticate,
  authorize(...MEMBERSHIP_PLAN_UPDATE),
  membershipPlanController.update
);
router.patch(
  '/:id/announce',
  authenticate,
  authorize(...MEMBERSHIP_PLAN_UPDATE),
  membershipPlanController.announce
);

module.exports = router;
