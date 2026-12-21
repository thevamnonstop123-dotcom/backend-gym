'use strict';

const express = require('express');
const router = express.Router();
const memberLifecycleController = require('../controllers/memberLifecycle.controller');

// Direct member registration + initial subscription + initial payment
router.post('/register', memberLifecycleController.registerMember);

// Renew existing member subscription
router.post('/:memberId/renew', memberLifecycleController.renewMemberSubscription);

// Preview plan switch credit & payable amount (read-only)
router.get(
  '/:memberId/switch-preview',
  memberLifecycleController.previewSwitchMemberPlan
);

// Switch member subscription plan
router.post('/:memberId/switch-plan', memberLifecycleController.switchMemberPlan);

// Settle partial balance for a member
router.post(
  '/:memberId/settle-balance',
  memberLifecycleController.settleMemberBalance
);

module.exports = router;