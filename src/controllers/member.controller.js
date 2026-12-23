'use strict';

const {
  listMembersService,
  getMemberByIdService,
  updateMemberProfileService,
  updateMemberStatusService,
} = require('../services/member.service');
const { getSafeApplicationError } = require('../utils/safe-error-log');

exports.listMembers = async (req, res) => {
  try {
    const result = await listMembersService(req.query);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to fetch members.',
      error: err.message,
    });
  }
};

exports.getMemberById = async (req, res) => {
  try {
    const member = await getMemberByIdService(req.params.memberId);
    return res.status(200).json({ member });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to fetch member details.',
      error: err.message,
    });
  }
};

exports.updateMemberProfile = async (req, res) => {
  try {
    const member = await updateMemberProfileService(req.params.memberId, req.body);
    return res.status(200).json({
      message: 'Member profile updated successfully.',
      member,
    });
  } catch (err) {
    const safeError = getSafeApplicationError(err);
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to update member profile.',
      error: safeError
        ? { code: safeError.code, message: safeError.message }
        : err.message,
    });
  }
};

exports.updateMemberStatus = async (req, res) => {
  try {
    const member = await updateMemberStatusService(req.params.memberId, req.body.status);
    return res.status(200).json({
      message: 'Member status updated successfully.',
      member,
    });
  } catch (err) {
    const safeError = getSafeApplicationError(err);
    return res.status(err.statusCode || 500).json({
      message: err.message || 'Failed to update member status.',
      error: safeError
        ? { code: safeError.code, message: safeError.message }
        : err.message,
    });
  }
};