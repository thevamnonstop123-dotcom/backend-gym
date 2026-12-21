'use strict';

const express = require('express');
const incomingError = require('../utils/incoming-error');
const router = express.Router();
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const P = require('../constants/rbac/permissions');

router.use(authenticate);
const subscriptionController = require('../controllers/subscription.controller');
const { renewMemberSubscription } = require('../controllers/memberLifecycle.controller');

// List subscriptions (?status=&member_id=&q=)
router.get('/', authorize(...P.SUBSCRIPTION_READ), subscriptionController.listSubscriptions);

// Renew subscription period by subscriptionId
router.post('/:subscriptionId/renew', authorize(...P.SUBSCRIPTION_CREATE), async (req, res) => {
  try {
    const { Subscription } = require('../models');
    const sub = await Subscription.findByPk(req.params.subscriptionId);
    if (!sub) {
      return res.status(404).json({ message: 'Subscription not found.' });
    }
    req.params.memberId = sub.member_id;
    req.body = {
      ...req.body,
      subscription_id: sub.subscription_id ?? sub.id,
    };
    return renewMemberSubscription(req, res);
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
});

// Get subscription details + payments
router.get('/:subscriptionId', authorize(...P.SUBSCRIPTION_READ), subscriptionController.getSubscriptionById);

// Update subscription status / expiry
router.patch('/:subscriptionId/status', authorize(...P.SUBSCRIPTION_UPDATE), subscriptionController.updateSubscriptionStatus);

// Change subscription plan & create switch payment record
router.post('/:subscriptionId/change-plan', authorize(...P.SUBSCRIPTION_CREATE), subscriptionController.changeSubscriptionPlan);

module.exports = router;