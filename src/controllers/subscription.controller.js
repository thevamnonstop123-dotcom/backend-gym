'use strict';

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
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load subscriptions.',
      error: err.message,
    });
  }
};

exports.getSubscriptionById = async (req, res) => {
  try {
    const subscription = await getSubscriptionByIdService(req.params.subscriptionId);
    return res.status(200).json({ subscription });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to load subscription details.',
      error: err.message,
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
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to update subscription status.',
      error: err.message,
    });
  }
};

exports.changeSubscriptionPlan = async (req, res) => {
  try {
    const result = await changeSubscriptionPlanService(req.params.subscriptionId, req.body);
    return res.status(200).json({
      message: 'Subscription plan changed.',
      ...result,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to change subscription plan.',
      error: err.message,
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
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to sync Stripe billing.',
      error: err.message,
    });
  }
};