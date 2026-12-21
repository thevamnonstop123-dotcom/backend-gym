'use strict';

const incomingError = require('../utils/incoming-error');

const {
  listMembersService,
  getMemberByIdService,
  updateMemberProfileService,
  updateMemberStatusService,
} = require('../services/member.service');

exports.listMembers = async (req, res) => {
  try {
    const result = await listMembersService(req.query);
    return res.status(200).json(result);
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.getMemberById = async (req, res) => {
  try {
    const member = await getMemberByIdService(req.params.memberId);
    return res.status(200).json({ member });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};

exports.updateMemberProfile = async (req, res) => {
  try {
    const member = await updateMemberProfileService(req.params.memberId, { ...req.body, updated_by: req.user.email });
    return res.status(200).json({
      message: 'Member profile updated successfully.',
      member,
    });
  } catch (err) {
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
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
    const safe = incomingError(err);
    return res.status(safe.status).json({
      message: safe.message,
      error: safe.message,
    });
  }
};