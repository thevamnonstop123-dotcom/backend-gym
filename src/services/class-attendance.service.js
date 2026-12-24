
'use strict';

const { Op, UniqueConstraintError } = require('sequelize');

const {
  sequelize,
  ClassAttendance,
  ClassBooking,
  GymClass,
  Member,
  Staff,
  Trainer
} = require('../models');

const {
  markSafeApplicationError
} = require('../utils/safe-error-log');

const GYM_TIME_ZONE = 'Asia/Yangon';
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const attendanceAttributes = [
  'classAttendanceId',
  'attendanceDate',
  'classId',
  'memberId',
  'guestName',
  'bookingId',
  'checkedInAt',
  'status'
];

const classAttributes = [
  'classId',
  'name',
  'startsAt',
  'endsAt',
  'status',
  'location'
];

const memberAttributes = [
  ['member_id', 'memberId'],
  ['member_code', 'memberCode'],
  ['full_name', 'fullName'],
  'status'
];

function getGymLocalDate(value) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: GYM_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(value);
  const dateParts = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
}

function appError(code, status, message) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return markSafeApplicationError(error);
}

// Convert database duplicate errors into safe HTTP 409 errors.
async function createAttendanceSafely(data, transaction = null) {
  try {
    return await ClassAttendance.create(
      data,
      transaction ? { transaction } : undefined
    );
  } catch (error) {
    if (
      error instanceof UniqueConstraintError ||
      error.name === 'SequelizeUniqueConstraintError'
    ) {
      throw appError(
        'ATTENDANCE_ALREADY_RECORDED',
        409,
        'Attendance already recorded'
      );
    }

    throw error;
  }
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
  if (value === undefined) {
    return getGymLocalDate(new Date());
  }

  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    throw appError('VALIDATION_ERROR', 400, 'Invalid attendance date');
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw appError('VALIDATION_ERROR', 400, 'Invalid attendance date');
  }

  return value;
}

function validatePhone(value) {
  if (
    typeof value !== 'string' ||
    !/^\+?[0-9\s-]{7,20}$/.test(value.trim())
  ) {
    throw appError('VALIDATION_ERROR', 400, 'Invalid guest phone number');
  }

  return value.trim();
}

function validateClassAvailability(gymClass) {
  if (!['scheduled', 'active'].includes(gymClass.status)) {
    throw appError(
      'CLASS_NOT_AVAILABLE',
      409,
      'Class is not available for attendance'
    );
  }

  const now = new Date();
  const startsAt = new Date(gymClass.startsAt);
  const endsAt = new Date(gymClass.endsAt);

  if (
    Number.isNaN(startsAt.getTime()) ||
    Number.isNaN(endsAt.getTime()) ||
    startsAt >= endsAt
  ) {
    throw appError(
      'CLASS_NOT_AVAILABLE',
      409,
      'Invalid class schedule'
    );
  }

  if (now < startsAt || now > endsAt) {
    throw appError(
      'CLASS_NOT_AVAILABLE',
      409,
      'Attendance is only allowed during class time'
    );
  }

  return getGymLocalDate(startsAt);
}

function validateAttendanceDateForClass(attendanceDate, classDate) {
  if (attendanceDate !== classDate) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Attendance date must match the scheduled class date'
    );
  }
}

// Find the Trainer profile linked to the authenticated user.
async function getTrainerId(user) {
  if (!user || !user.userId) {
    throw appError(
      'AUTHENTICATION_REQUIRED',
      401,
      'Authentication is required'
    );
  }

  const trainer = await Trainer.findOne({
    attributes: ['trainerId'],
    include: [
      {
        model: Staff,
        as: 'staff',
        attributes: [],
        where: {
          userId: validateId(user.userId, 'userId')
        },
        required: true
      }
    ]
  });

  return trainer ? trainer.trainerId : null;
}

// Only apply Trainer scope to users whose role is Trainer.
async function getTrainerAttendanceScope(user) {
  if (user?.role?.name !== 'Trainer') {
    return null;
  }

  return getTrainerId(user);
}

// List attendance records.
// Trainer can only see attendance belonging to their own classes.
async function listAttendances(filters = {}, user = null) {
  if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
    throw appError('VALIDATION_ERROR', 400, 'Attendance filters must be an object');
  }

  const page = filters.page === undefined ? DEFAULT_PAGE : Number(filters.page);
  const limit = filters.limit === undefined ? DEFAULT_LIMIT : Number(filters.limit);

  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger((page - 1) * limit)) {
    throw appError('VALIDATION_ERROR', 400, 'Invalid page number');
  }

  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw appError('VALIDATION_ERROR', 400, `Limit must be between 1 and ${MAX_LIMIT}`);
  }

  const where = {};

  if (filters.classId !== undefined) {
    where.classId = validateId(filters.classId, 'classId');
  }

  if (filters.attendanceDate !== undefined) {
    where.attendanceDate = validateDate(filters.attendanceDate);
  }

  if (filters.status !== undefined) {
    const allowedStatuses = ['attended', 'missed', 'cancelled'];

    if (!allowedStatuses.includes(filters.status)) {
      throw appError('VALIDATION_ERROR', 400, 'Invalid attendance status');
    }

    where.status = filters.status;
  }

  const trainerId = await getTrainerAttendanceScope(user);

  // A Trainer without a Trainer profile cannot see any attendance.
  if (user?.role?.name === 'Trainer' && !trainerId) {
    return {
      data: [],
      pagination: {
        page,
        limit,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: page > 1
      }
    };
  }

  const result = await ClassAttendance.findAndCountAll({
    attributes: attendanceAttributes,
    where,
    include: [
      {
        model: GymClass,
        as: 'gymClass',
        attributes: classAttributes,
        ...(trainerId !== null
          ? {
              where: { trainerId },
              required: true
            }
          : {})
      },
      {
        model: Member,
        as: 'member',
        attributes: memberAttributes
      }
    ],
    distinct: true,
    col: 'class_attendance_id',
    limit,
    offset: (page - 1) * limit,
    order: [
      ['attendanceDate', 'DESC'],
      ['classAttendanceId', 'DESC']
    ]
  });

  return {
    data: result.rows,
    pagination: {
      page,
      limit,
      total: result.count,
      totalPages: result.count === 0 ? 0 : Math.ceil(result.count / limit),
      hasNextPage: page * limit < result.count,
      hasPreviousPage: page > 1
    }
  };
}

// Get one attendance record.
// Trainer cannot access another Trainer's class attendance.
async function getAttendance(id, user = null) {
  const attendanceId = validateId(id, 'attendanceId');

  const trainerId = await getTrainerAttendanceScope(user);

  if (user?.role?.name === 'Trainer' && !trainerId) {
    throw appError('ATTENDANCE_NOT_FOUND', 404, 'Attendance not found');
  }

  const attendance = await ClassAttendance.findOne({
    attributes: attendanceAttributes,
    where: {
      classAttendanceId: attendanceId
    },
    include: [
      {
        model: GymClass,
        as: 'gymClass',
        attributes: classAttributes,
        ...(trainerId !== null
          ? {
              where: { trainerId },
              required: true
            }
          : {})
      },
      {
        model: Member,
        as: 'member',
        attributes: memberAttributes
      }
    ]
  });

  if (!attendance) {
    throw appError('ATTENDANCE_NOT_FOUND', 404, 'Attendance not found');
  }

  return attendance;
}

async function recordMemberAttendance(data, userId) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw appError('VALIDATION_ERROR', 400, 'Attendance data must be an object');
  }
  const classId = validateId(data.classId, 'classId');
  const memberId = validateId(data.memberId, 'memberId');
  userId = validateId(userId, 'userId');
  const attendanceDate = validateDate(data.attendanceDate);

  return sequelize.transaction(async (transaction) => {
    const gymClass = await GymClass.findByPk(classId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!gymClass) {
      throw appError('CLASS_NOT_FOUND', 404, 'Class not found');
    }

    const classDate = validateClassAvailability(gymClass);
    validateAttendanceDateForClass(attendanceDate, classDate);

    const member = await Member.findByPk(memberId, { transaction });

    if (!member || member.status !== 'active') {
      throw appError('MEMBER_NOT_FOUND', 404, 'Active member not found');
    }

    const booking = await ClassBooking.findOne({
      where: {
        classId,
        memberId,
        status: 'booked'
      },
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!booking) {
      throw appError(
        'BOOKING_NOT_FOUND',
        404,
        'Active class booking not found'
      );
    }

    if (Number(booking.classId) !== classId || Number(booking.memberId) !== memberId) {
      throw appError('BOOKING_NOT_FOUND', 404, 'Active class booking not found');
    }

    const existing = await ClassAttendance.findOne({
      where: {
        classId,
        memberId,
        attendanceDate
      },
      transaction
    });

    if (existing) {
      throw appError(
        'ATTENDANCE_ALREADY_RECORDED',
        409,
        'Attendance already recorded'
      );
    }

    return createAttendanceSafely({
      classId,
      memberId,
      bookingId: booking.bookingId,
      attendanceDate,
      checkedInAt: new Date(),
      status: 'attended',
      recordedBy: userId
    }, transaction);
  });
}

async function recordGuestAttendance(data, userId) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw appError('VALIDATION_ERROR', 400, 'Attendance data must be an object');
  }
  const classId = validateId(data.classId, 'classId');
  userId = validateId(userId, 'userId');

  if (typeof data.guestName !== 'string') {
    throw appError('VALIDATION_ERROR', 400, 'Guest name is required');
  }

  const guestName = data.guestName.trim();

  if (!guestName || guestName.length > 120) {
    throw appError('VALIDATION_ERROR', 400, 'Invalid guest name');
  }

  const guestPhone = validatePhone(data.guestPhone);
  const attendanceDate = validateDate(data.attendanceDate);

  return sequelize.transaction(async (transaction) => {
    // This lock is shared with class booking so reserved member seats and
    // guest check-ins cannot concurrently exceed capacity.
    const gymClass = await GymClass.findByPk(classId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!gymClass) {
      throw appError('CLASS_NOT_FOUND', 404, 'Class not found');
    }

    const classDate = validateClassAvailability(gymClass);
    validateAttendanceDateForClass(attendanceDate, classDate);

    const existingGuest = await ClassAttendance.findOne({
      where: {
        classId,
        guestPhone,
        attendanceDate,
        memberId: null
      },
      transaction
    });

    if (existingGuest) {
      throw appError(
        'ATTENDANCE_ALREADY_RECORDED',
        409,
        'Guest attendance already recorded'
      );
    }

    const bookedBookings = await ClassBooking.findAll({
      where: { classId, status: 'booked' },
      attributes: ['bookingId'],
      transaction
    });
    const attendedMembers = await ClassAttendance.findAll({
      where: {
        classId,
        attendanceDate,
        memberId: { [Op.not]: null },
        status: 'attended'
      },
      attributes: ['bookingId'],
      transaction
    });
    const guestCheckIns = await ClassAttendance.count({
      where: {
        classId,
        attendanceDate,
        memberId: null,
        status: 'attended'
      },
      transaction
    });

    // Count a checked-in member's seat even if their booking was later
    // cancelled. Booked seats and their attendance records count only once.
    const occupiedBookingIds = new Set(
      bookedBookings.map((booking) => String(booking.bookingId))
    );
    let attendedMembersWithoutBooking = 0;
    for (const attendance of attendedMembers) {
      if (attendance.bookingId === null) {
        attendedMembersWithoutBooking++;
      } else {
        occupiedBookingIds.add(String(attendance.bookingId));
      }
    }
    const occupiedSeats =
      occupiedBookingIds.size + attendedMembersWithoutBooking + guestCheckIns;

    if (occupiedSeats >= gymClass.capacity) {
      throw appError('CLASS_FULL', 409, 'Class is full');
    }

    return createAttendanceSafely({
      classId,
      memberId: null,
      guestName,
      guestPhone,
      bookingId: null,
      attendanceDate,
      checkedInAt: new Date(),
      status: 'attended',
      recordedBy: userId
    }, transaction);
  });
}

async function updateAttendanceStatus(id, status) {
  const attendanceId = validateId(id, 'attendanceId');
  const allowedStatuses = ['attended', 'missed', 'cancelled'];

  if (!allowedStatuses.includes(status)) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Invalid attendance status'
    );
  }

  return sequelize.transaction(async (transaction) => {
    const initialAttendance = await ClassAttendance.findByPk(attendanceId, {
      transaction
    });

    if (!initialAttendance) {
      throw appError('ATTENDANCE_NOT_FOUND', 404, 'Attendance not found');
    }

    // Serialize status changes with capacity-sensitive check-ins for this class.
    await GymClass.findByPk(initialAttendance.classId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    const attendance = await ClassAttendance.findByPk(attendanceId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!attendance) {
      throw appError('ATTENDANCE_NOT_FOUND', 404, 'Attendance not found');
    }

    if (attendance.status === 'cancelled' && status !== 'cancelled') {
      throw appError(
        'ATTENDANCE_STATUS_TRANSITION_INVALID',
        409,
        'Cancelled attendance cannot be reopened'
      );
    }

    attendance.status = status;
    await attendance.save({ transaction });

    return attendance;
  });
}

module.exports = {
  listAttendances,
  getAttendance,
  recordMemberAttendance,
  recordGuestAttendance,
  updateAttendanceStatus
};
