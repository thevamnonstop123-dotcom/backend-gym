'use strict';

const express = require('express');
const router = express.Router();
const subscriptionController = require('../controllers/subscription.controller');
const { renewMemberSubscription } = require('../controllers/memberLifecycle.controller');

// List subscriptions (?status=&member_id=&q=)
router.get('/', subscriptionController.listSubscriptions);

// Sync Stripe invoice / payment intent / subscription status
router.post('/stripe-sync', subscriptionController.syncStripeBilling);

// Renew subscription period by subscriptionId
router.post('/:subscriptionId/renew', async (req, res) => {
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
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to renew subscription.',
      error: err.message,
    });
  }
});

// Get subscription details + payments
router.get('/:subscriptionId', subscriptionController.getSubscriptionById);

// Update subscription status / expiry
router.patch('/:subscriptionId/status', subscriptionController.updateSubscriptionStatus);

// Change subscription plan & create switch payment record
router.post('/:subscriptionId/change-plan', subscriptionController.changeSubscriptionPlan);

module.exports = router;