
'use strict';

const attendanceService = require('../services/gym-attendance.service');
const {
  markSafeApplicationError
} = require('../utils/safe-error-log');

function validationError(message) {
  const error = new Error(message);
  error.code = 'VALIDATION_ERROR';
  error.status = 400;
  return markSafeApplicationError(error);
}

// GET /api/gym-attendance
async function listAttendances(req, res, next) {
  try {
    const result = await attendanceService.listAttendances(req.query);

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/gym-attendance/:id
async function getAttendance(req, res, next) {
  try {
    const data = await attendanceService.getAttendance(req.params.id);

    return res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/gym-attendance/check-in
async function checkIn(req, res, next) {
  try {
    const memberId = req.body?.memberId;
    const numericMemberId = Number(memberId);

    if (
      (typeof memberId !== 'number' && typeof memberId !== 'string') ||
      !Number.isSafeInteger(numericMemberId) ||
      numericMemberId <= 0
    ) {
      throw validationError('memberId must be a positive integer');
    }

    const data = await attendanceService.checkIn(
      memberId,
      req.user.userId
    );

    return res.status(201).json({
      success: true,
      message: 'Member checked in successfully',
      data
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/gym-attendance/check-out/:memberId
async function checkOut(req, res, next) {
  try {
    const data = await attendanceService.checkOut(
      req.params.memberId,
      req.user.userId
    );

    return res.status(200).json({
      success: true,
      message: 'Member checked out successfully',
      data
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listAttendances,
  getAttendance,
  checkIn,
  checkOut
};
