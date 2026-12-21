
'use strict';

const memberService = require('../services/member.service');

async function searchMembers(req, res, next) {
  try {
    const result = await memberService.searchMembers(req.query);

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    return next(error);
  }
}

async function createMember(req, res, next) {
  try {
    const member = await memberService.createMember(req.body);

    return res.status(201).json({
      success: true,
      message: 'Member created successfully.',
      data: member
    });
  } catch (error) {
    return next(error);
  }
}

async function updateMember(req, res, next) {
  try {
    const member = await memberService.updateMember(
      req.params.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: 'Member updated successfully.',
      data: member
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteMember(req, res, next) {
  try {
    const result = await memberService.deleteMember(req.params.id);

    return res.status(200).json({
      success: true,
      message: 'Member deleted successfully.',
      data: result
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  searchMembers,
  createMember,
  updateMember,
  deleteMember
};
