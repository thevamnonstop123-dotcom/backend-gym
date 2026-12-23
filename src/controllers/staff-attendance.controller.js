
'use strict';

const staffAttendanceService = require(
  '../services/staff-attendance.service'
);

// GET /api/staff-attendance
async function listAttendances(req, res, next) {
  try {
    const result = await staffAttendanceService.listAttendances(
      req.query
    );

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/staff-attendance/:id
async function getAttendance(req, res, next) {
  try {
    const attendance = await staffAttendanceService.getAttendance(
      req.params.id
    );

    return res.status(200).json({
      success: true,
      data: attendance
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/staff-attendance
async function createAttendance(req, res, next) {
  try {
    const attendance = await staffAttendanceService.createAttendance(
      req.body,
      req.user.userId
    );

    return res.status(201).json({
      success: true,
      message: 'Staff attendance created successfully',
      data: attendance
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/staff-attendance/check-in
async function checkIn(req, res, next) {
  try {
    const attendance = await staffAttendanceService.checkIn(
      req.body.staffId,
      req.user.userId
    );

    return res.status(201).json({
      success: true,
      message: 'Staff checked in successfully',
      data: attendance
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/staff-attendance/check-out
async function checkOut(req, res, next) {
  try {
    const attendance = await staffAttendanceService.checkOut(
      req.body.staffId,
      req.user.userId
    );

    return res.status(200).json({
      success: true,
      message: 'Staff checked out successfully',
      data: attendance
    });
  } catch (error) {
    return next(error);
  }
}

// DELETE /api/staff-attendance/:id
async function deleteAttendance(req, res, next) {
  try {
    const result = await staffAttendanceService.deleteAttendance(
      req.params.id
    );

    return res.status(200).json({
      success: true,
      message: result.message,
      data: {
        staffWorkAttendanceId: result.staffWorkAttendanceId
      }
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listAttendances,
  getAttendance,
  createAttendance,
  checkIn,
  checkOut,
  deleteAttendance
};
