
'use strict';

const attendanceService = require('../services/class-attendance.service');

// GET /api/class-attendance
async function listAttendances(req, res, next) {
  try {
    const result = await attendanceService.listAttendances(
      req.query,
      req.user
    );

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/class-attendance/:id
async function getAttendance(req, res, next) {
  try {
    const data = await attendanceService.getAttendance(
      req.params.id,
      req.user
    );

    return res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/class-attendance/member
async function recordMemberAttendance(req, res, next) {
  try {
    const data = await attendanceService.recordMemberAttendance(
      req.body,
      req.user.userId
    );

    return res.status(201).json({
      success: true,
      message: 'Member attendance recorded successfully',
      data
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/class-attendance/guest
async function recordGuestAttendance(req, res, next) {
  try {
    const data = await attendanceService.recordGuestAttendance(
      req.body,
      req.user.userId
    );

    return res.status(201).json({
      success: true,
      message: 'Guest attendance recorded successfully',
      data
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/class-attendance/:id/status
async function updateAttendanceStatus(req, res, next) {
  try {
    const data = await attendanceService.updateAttendanceStatus(
      req.params.id,
      req.body?.status
    );

    return res.status(200).json({
      success: true,
      message: 'Attendance status updated successfully',
      data
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listAttendances,
  getAttendance,
  recordMemberAttendance,
  recordGuestAttendance,
  updateAttendanceStatus
};
