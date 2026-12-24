'use strict';

const {
  registerMemberService,
  renewMemberSubscriptionService,
  switchMemberPlanService,
  previewSwitchMemberPlanService,
  settleMemberBalanceService,
} = require('../services/memberLifecycle.service');
const { getSafeApplicationError } = require('../utils/safe-error-log');

exports.registerMember = async (req, res) => {
  try {
    const result = await registerMemberService(req.body);
    return res.status(201).json({
      message: 'Member registered successfully.',
      ...result,
    });
  } catch (err) {
    const safeError = getSafeApplicationError(err);
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to register member.',
      error: safeError
        ? { code: safeError.code, message: safeError.message }
        : err.message,
    });
  }
};

exports.renewMemberSubscription = async (req, res) => {
  try {
    const result = await renewMemberSubscriptionService(
      req.params.memberId,
      req.body
    );
    return res.status(200).json({
      message: 'Member subscription renewed successfully.',
      ...result,
      credit_balance: result?.member?.credit_balance ?? result?.credit?.remaining_credit ?? 0,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to renew member subscription.',
      error: err.message,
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
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to preview plan switch.',
      error: err.message,
    });
  }
};

exports.switchMemberPlan = async (req, res) => {
  try {
    const result = await switchMemberPlanService(
      req.params.memberId,
      req.body
    );
    return res.status(200).json({
      message: 'Member plan switched successfully.',
      ...result,
      credit_balance: result?.member?.credit_balance ?? result?.credit?.remaining_credit ?? 0,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to switch member plan.',
      error: err.message,
    });
  }
};

exports.settleMemberBalance = async (req, res) => {
  try {
    const result = await settleMemberBalanceService(
      req.params.memberId,
      req.body
    );
    return res.status(200).json({
      message: 'Member partial balance settled successfully.',
      ...result,
      credit_balance: result?.member?.credit_balance ?? 0,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to settle member balance.',
      remaining_amount: err.remaining_amount,
      error: err.message,
    });
  }
};
function buildActorFromReq(req) {
  const user = req?.user;
  if (!user) return null;
  return {
    user_id: user.user_id ?? user.userId ?? user.id ?? null,
    name: user.name ?? user.full_name ?? user.email ?? null,
    email: user.email ?? null,
    role:
      typeof user.role === 'string'
        ? user.role
        : user.role?.name ?? user.role_name ?? null,
  };
}