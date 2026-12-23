
'use strict';

const { Op } = require('sequelize');

const {
  StaffWorkAttendance,
  Staff
} = require('../models');

const {
  markSafeApplicationError
} = require('../utils/safe-error-log');

const SCHEDULED_IN = '09:00:00';
const SCHEDULED_OUT = '17:00:00';
const TIME_ZONE = 'Asia/Yangon';

function appError(code, status, message) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return markSafeApplicationError(error);
}

function validateId(value, fieldName) {
  const id = Number(value);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      `${fieldName} must be a positive integer`
    );
  }

  return id;
}

function validateDate(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) ||
    new Date(`${value}T00:00:00.000Z`)
      .toISOString()
      .slice(0, 10) !== value
  ) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Invalid attendance date'
    );
  }

  return value;
}

function validateTime(value, fieldName) {
  if (
    typeof value !== 'string' ||
    !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)
  ) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      `Invalid ${fieldName}`
    );
  }

  return value.length === 5 ? `${value}:00` : value;
}

function validateTimestamp(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T/.test(value) ||
    !/(Z|[+-]\d{2}:\d{2})$/.test(value)
  ) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      `${fieldName} must be an ISO timestamp with timezone`
    );
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      `Invalid ${fieldName}`
    );
  }

  return date;
}

function getYangonDateTime(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);

  const values = {};

  for (const part of parts) {
    if (part.type !== 'literal') {
      values[part.type] = part.value;
    }
  }

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}:${values.second}`
  };
}

const staffAttributes = [
  'staffId',
  'fullName',
  'position',
  'status'
];

const attendanceAttributes = [
  'staffWorkAttendanceId',
  'staffId',
  'date',
  'scheduledIn',
  'scheduledOut',
  'actualIn',
  'actualOut',
  'status'
];

function validateSearch(value) {
  if (
    typeof value !== 'string' ||
    value.trim().length < 1 ||
    value.trim().length > 100
  ) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Search must be between 1 and 100 characters'
    );
  }

  return value.trim();
}

// List Staff Attendances
async function listAttendances(filters = {}) {
  const where = {};

  const page = filters.page === undefined
    ? 1
    : Number(filters.page);

  const limit = filters.limit === undefined
    ? 10
    : Number(filters.limit);

  if (!Number.isSafeInteger(page) || page < 1) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Invalid page number'
    );
  }

  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Limit must be between 1 and 100'
    );
  }

  const offset = (page - 1) * limit;

  if (!Number.isSafeInteger(offset)) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Invalid page number'
    );
  }

  if (filters.staffId !== undefined) {
    where.staffId = validateId(filters.staffId, 'staffId');
  }

  if (
    filters.date !== undefined &&
    (filters.dateFrom !== undefined || filters.dateTo !== undefined)
  ) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Use either date or dateFrom/dateTo filters'
    );
  }

  if (filters.date !== undefined) {
    where.date = validateDate(filters.date);
  }

  if (
    filters.dateFrom !== undefined ||
    filters.dateTo !== undefined
  ) {
    const dateRange = {};

    if (filters.dateFrom !== undefined) {
      dateRange[Op.gte] = validateDate(filters.dateFrom);
    }

    if (filters.dateTo !== undefined) {
      dateRange[Op.lte] = validateDate(filters.dateTo);
    }

    if (
      dateRange[Op.gte] &&
      dateRange[Op.lte] &&
      dateRange[Op.gte] > dateRange[Op.lte]
    ) {
      throw appError(
        'VALIDATION_ERROR',
        400,
        'dateFrom must not be after dateTo'
      );
    }

    where.date = dateRange;
  }

  if (filters.status !== undefined) {
    const allowedStatuses = [
      'present',
      'late',
      'absent'
    ];

    if (!allowedStatuses.includes(filters.status)) {
      throw appError(
        'VALIDATION_ERROR',
        400,
        'Invalid attendance status'
      );
    }

    where.status = filters.status;
  }

  const staffWhere = filters.search === undefined
    ? undefined
    : {
      fullName: {
        [Op.like]: `%${validateSearch(filters.search)}%`
      }
    };

  const result = await StaffWorkAttendance.findAndCountAll({
    attributes: attendanceAttributes,
    where,
    include: [
      {
        model: Staff,
        as: 'staff',
        attributes: staffAttributes,
        required: true,
        ...(staffWhere ? { where: staffWhere } : {})
      }
    ],
    limit,
    offset,
    order: [
      ['date', 'DESC'],
      ['staffWorkAttendanceId', 'DESC']
    ]
  });

  return {
    data: result.rows,
    pagination: {
      total: result.count,
      page,
      limit,
      totalPages: Math.ceil(result.count / limit),
      hasNextPage: page * limit < result.count,
      hasPreviousPage: page > 1
    }
  };
}

// Get Single Staff Attendance
async function getAttendance(id) {
  const attendanceId = validateId(
    id,
    'staffWorkAttendanceId'
  );

  const attendance = await StaffWorkAttendance.findByPk(
    attendanceId,
    {
      include: [
        {
          model: Staff,
          as: 'staff',
          attributes: staffAttributes
        }
      ],
      attributes: attendanceAttributes
    }
  );

  if (!attendance) {
    throw appError(
      'ATTENDANCE_NOT_FOUND',
      404,
      'Staff attendance not found'
    );
  }

  return attendance;
}

// Create Manual Staff Attendance
async function createAttendance(data = {}, recordedBy) {
  const staffId = validateId(data.staffId, 'staffId');
  const userId = validateId(recordedBy, 'recordedBy');

  const date = validateDate(data.date);

  const scheduledIn = validateTime(
    data.scheduledIn || SCHEDULED_IN,
    'scheduledIn'
  );

  const scheduledOut = validateTime(
    data.scheduledOut || SCHEDULED_OUT,
    'scheduledOut'
  );

  const actualIn = validateTimestamp(
    data.actualIn,
    'actualIn'
  );

  const actualOut = validateTimestamp(
    data.actualOut,
    'actualOut'
  );

  const allowedStatuses = [
    'present',
    'late',
    'absent'
  ];

  const status = data.status || 'present';

  if (!allowedStatuses.includes(status)) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Invalid attendance status'
    );
  }

  if (actualOut && !actualIn) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Check-in time is required before check-out'
    );
  }

  if (actualIn && actualOut && actualOut <= actualIn) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Check-out time must be after check-in time'
    );
  }

  if (
    data.notes !== undefined &&
    data.notes !== null &&
    typeof data.notes !== 'string'
  ) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Notes must be text'
    );
  }

  const staff = await Staff.findByPk(staffId);

  if (!staff) {
    throw appError(
      'STAFF_NOT_FOUND',
      404,
      'Staff member not found'
    );
  }

  const existingAttendance = await StaffWorkAttendance.findOne({
    where: {
      staffId,
      date
    }
  });

  if (existingAttendance) {
    throw appError(
      'DUPLICATE_ATTENDANCE',
      409,
      'Attendance record already exists for this staff member and date'
    );
  }

  const attendance = await StaffWorkAttendance.create({
    staffId,
    date,
    scheduledIn,
    scheduledOut,
    actualIn,
    actualOut,
    status,
    notes: data.notes?.trim() || null,
    recordedBy: userId
  });

  return getAttendance(attendance.staffWorkAttendanceId);
}

// Receptionist / Admin Check-in for a Staff member
async function checkIn(staffId, recordedBy) {
  const id = validateId(staffId, 'staffId');
  const userId = validateId(recordedBy, 'recordedBy');

  const staff = await Staff.findByPk(id);

  if (!staff || staff.status !== 'Active') {
    throw appError(
      'STAFF_NOT_FOUND',
      404,
      'Active staff member not found'
    );
  }

  const current = getYangonDateTime();

  const existingAttendance = await StaffWorkAttendance.findOne({
    where: {
      staffId: id,
      date: current.date
    }
  });

  if (existingAttendance) {
    throw appError(
      'ALREADY_CHECKED_IN',
      409,
      'This staff member already has an attendance record today'
    );
  }

  const status = current.time > SCHEDULED_IN
    ? 'late'
    : 'present';

  const attendance = await StaffWorkAttendance.create({
    staffId: id,
    date: current.date,
    scheduledIn: SCHEDULED_IN,
    scheduledOut: SCHEDULED_OUT,
    actualIn: new Date(),
    actualOut: null,
    status,
    recordedBy: userId
  });

  return getAttendance(attendance.staffWorkAttendanceId);
}

// Receptionist / Admin Check-out for a Staff member
async function checkOut(staffId, recordedBy) {
  const id = validateId(staffId, 'staffId');
  const userId = validateId(recordedBy, 'recordedBy');

  const staff = await Staff.findByPk(id);

  if (!staff || staff.status !== 'Active') {
    throw appError(
      'STAFF_NOT_FOUND',
      404,
      'Active staff member not found'
    );
  }

  const current = getYangonDateTime();

  const attendance = await StaffWorkAttendance.findOne({
    where: {
      staffId: id,
      date: current.date
    }
  });

  if (!attendance) {
    throw appError(
      'ATTENDANCE_NOT_FOUND',
      404,
      'No check-in record found for this staff member today'
    );
  }

  if (!attendance.actualIn) {
    throw appError(
      'CHECK_IN_REQUIRED',
      400,
      'Staff member must check in before checking out'
    );
  }

  if (attendance.actualOut) {
    throw appError(
      'ALREADY_CHECKED_OUT',
      409,
      'This staff member has already checked out today'
    );
  }

  await attendance.update({
    actualOut: new Date()
  });

  return getAttendance(attendance.staffWorkAttendanceId);
}

// Delete Staff Attendance
async function deleteAttendance(id) {
  const attendanceId = validateId(
    id,
    'staffWorkAttendanceId'
  );

  const attendance = await StaffWorkAttendance.findByPk(
    attendanceId
  );

  if (!attendance) {
    throw appError(
      'ATTENDANCE_NOT_FOUND',
      404,
      'Staff attendance not found'
    );
  }

  await attendance.destroy();

  return {
    staffWorkAttendanceId: attendanceId,
    message: 'Staff attendance deleted successfully'
  };
}

module.exports = {
  listAttendances,
  getAttendance,
  createAttendance,
  checkIn,
  checkOut,
  deleteAttendance
};
