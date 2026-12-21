'use strict';

const incomingError = require('../utils/incoming-error');

const {
  registerMemberService,
  renewMemberSubscriptionService,
  switchMemberPlanService,
  previewSwitchMemberPlanService,
  settleMemberBalanceService,
} = require('../services/memberLifecycle.service');

function requestActor(req) {
  const user = req.user;
  return { user_id: user.userId, full_name: user.email, role: user.role.name };
}

exports.registerMember = async (req, res) => {
  try {
    const result = await registerMemberService(req.body, requestActor(req));
    return res.status(201).json({
      message: 'Member registered successfully.',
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

exports.renewMemberSubscription = async (req, res) => {
  try {
    const result = await renewMemberSubscriptionService(
      req.params.memberId,
      req.body,
      requestActor(req)
    );
    return res.status(200).json({
      message: 'Member subscription renewed successfully.',
      ...result,
      credit_balance: result?.member?.credit_balance ?? result?.credit?.remaining_credit ?? 0,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.previewSwitchMemberPlan = async (req, res) => {
  try {
    const input = {
      ...req.query,
      ...req.body,
    };
    const result = await previewSwitchMemberPlanService(
      req.params.memberId,
      input
    );
    return res.status(200).json({
      message: 'Plan switch credit preview calculated.',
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

exports.switchMemberPlan = async (req, res) => {
  try {
    const result = await switchMemberPlanService(
      req.params.memberId,
      req.body,
      requestActor(req)
    );
    return res.status(200).json({
      message: 'Member plan switched successfully.',
      ...result,
      credit_balance: result?.member?.credit_balance ?? result?.credit?.remaining_credit ?? 0,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.settleMemberBalance = async (req, res) => {
  try {
    const result = await settleMemberBalanceService(
      req.params.memberId,
      req.body,
      requestActor(req)
    );
    return res.status(200).json({
      message: 'Member partial balance settled successfully.',
      ...result,
      credit_balance: result?.member?.credit_balance ?? 0,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      remaining_amount: safe.status < 500 ? err.remaining_amount : undefined,
      error: safe.message,
    });
  }
};