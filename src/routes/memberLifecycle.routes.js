'use strict';

const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const P = require('../constants/rbac/permissions');

router.use(authenticate);
const memberLifecycleController = require('../controllers/memberLifecycle.controller');

// Direct member registration + initial subscription + initial payment
router.post('/register', authorize(...P.SUBSCRIPTION_CREATE), memberLifecycleController.registerMember);

// Renew existing member subscription
router.post('/:memberId/renew', authorize(...P.SUBSCRIPTION_CREATE), memberLifecycleController.renewMemberSubscription);

// Preview plan switch credit & payable amount (read-only)
router.get(
  '/:memberId/switch-preview', authorize(...P.SUBSCRIPTION_READ),
  memberLifecycleController.previewSwitchMemberPlan
);

// Switch member subscription plan
router.post('/:memberId/switch-plan', authorize(...P.SUBSCRIPTION_CREATE), memberLifecycleController.switchMemberPlan);

// Settle partial balance for a member
router.post(
  '/:memberId/settle-balance', authorize(...P.PAYMENT_CREATE), authorize(...P.SUBSCRIPTION_CREATE),
  memberLifecycleController.settleMemberBalance
);

module.exports = router;