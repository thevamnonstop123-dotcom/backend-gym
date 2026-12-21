'use strict';

const incomingError = require('../utils/incoming-error');

const {
  listSubscriptionsService,
  getSubscriptionByIdService,
  updateSubscriptionStatusService,
  changeSubscriptionPlanService,
  syncStripeBillingService,
} = require('../services/subscription.service');

exports.listSubscriptions = async (req, res) => {
  try {
    const subscriptions = await listSubscriptionsService(req.query);
    return res.status(200).json({
      data: subscriptions,
      total: subscriptions.length,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.getSubscriptionById = async (req, res) => {
  try {
    const subscription = await getSubscriptionByIdService(req.params.subscriptionId);
    return res.status(200).json({ subscription });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.updateSubscriptionStatus = async (req, res) => {
  try {
    const subscription = await updateSubscriptionStatusService(
      req.params.subscriptionId,
      req.body
    );
    return res.status(200).json({
      message: 'Subscription status updated.',
      subscription,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.changeSubscriptionPlan = async (req, res) => {
  try {
    const result = await changeSubscriptionPlanService(req.params.subscriptionId, req.body, { user_id: req.user.userId, full_name: req.user.email, role: req.user.role.name });
    return res.status(200).json({
      message: 'Subscription plan changed.',
      ...result,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.syncStripeBilling = async (req, res) => {
  try {
    const result = await syncStripeBillingService(req.body);
    return res.status(200).json({
      message: 'Stripe billing synced.',
      ...result,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};