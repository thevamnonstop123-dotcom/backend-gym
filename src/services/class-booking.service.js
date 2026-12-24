
'use strict';

const {
  sequelize,
  ClassBooking,
  GymClass,
  Member,
  Staff,
  Trainer
} = require('../models');
const ROLES = require('../constants/rbac/roles');
const notificationService = require('./notification.service');

const {
  markSafeApplicationError
} = require('../utils/safe-error-log');

function appError(code, status, message) {
  const error = new Error(message);
  error.code = code;
  error.status = status;

  return markSafeApplicationError(error);
}

function validateId(value, fieldName) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw appError('VALIDATION_ERROR', 400, `${fieldName} must be a positive integer`);
  }
  return id;
}

async function createBooking(data, userId) {
  if (!data || data.classId === undefined || data.memberId === undefined) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'classId and memberId are required'
    );
  }
  const classId = validateId(data.classId, 'classId');
  const memberId = validateId(data.memberId, 'memberId');
  const bookedBy = validateId(userId, 'userId');

  return sequelize.transaction(async (transaction) => {
    // Locking the parent class serializes all booking attempts for this class.
    // This works with MySQL InnoDB and avoids relying on a migration/index.
    const gymClass = await GymClass.findByPk(classId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!gymClass) {
      throw appError('CLASS_NOT_FOUND', 404, 'Class not found');
    }

    if (gymClass.status !== 'scheduled') {
      throw appError(
        'CLASS_NOT_AVAILABLE',
        409,
        'Class is not available for booking'
      );
    }

    if (new Date(gymClass.startsAt) <= new Date()) {
      throw appError(
        'CLASS_BOOKING_CLOSED',
        409,
        'Class booking time has passed'
      );
    }

    const member = await Member.findByPk(memberId, { transaction });

    if (!member || member.status !== 'active') {
      throw appError(
        'MEMBER_NOT_FOUND',
        404,
        'Active member not found'
      );
    }

    const duplicate = await ClassBooking.findOne({
      where: {
        classId,
        memberId,
        status: 'booked'
      },
      transaction
    });

    if (duplicate) {
      throw appError(
        'BOOKING_ALREADY_EXISTS',
        409,
        'Member already booked this class'
      );
    }

    const bookingCount = await ClassBooking.count({
      where: {
        classId,
        status: 'booked'
      },
      transaction
    });

    if (bookingCount >= gymClass.capacity) {
      throw appError(
        'CLASS_FULL',
        409,
        'Class is full'
      );
    }

    const booking = await ClassBooking.create({
      classId,
      memberId,
      bookedBy,
      status: 'booked',
      bookedAt: new Date()
    }, { transaction });
    await notificationService.bookingEvent({ bookingId: booking.bookingId, classId, memberId, action: 'created', gymClass }, transaction);
    return booking;
  });
}

async function getTrainerScope(user) {
  if (user?.role?.name !== ROLES.TRAINER) {
    return null;
  }

  const userId = validateId(user.userId, 'userId');
  const trainer = await Trainer.findOne({
    attributes: ['trainerId'],
    include: [{
      model: Staff,
      as: 'staff',
      attributes: [],
      where: { userId },
      required: true
    }]
  });

  return trainer ? trainer.trainerId : null;
}

function bookingIncludes(trainerId, isTrainer) {
  return [
    {
      model: GymClass,
      as: 'gymClass',
      ...(isTrainer ? { where: { trainerId }, required: true } : {})
    },
    {
      model: Member,
      as: 'member',
      ...(isTrainer
        ? { attributes: [['member_id', 'memberId'], ['member_code', 'memberCode'], ['full_name', 'fullName'], 'status'] }
        : {})
    }
  ];
}

async function listBookings(user) {
  const isTrainer = user?.role?.name === ROLES.TRAINER;
  const trainerId = await getTrainerScope(user);

  if (isTrainer && !trainerId) {
    return [];
  }

  return ClassBooking.findAll({
    include: bookingIncludes(trainerId, isTrainer),
    order: [['bookedAt', 'DESC']]
  });
}

async function getBooking(id, user) {
  const bookingId = validateId(id, 'bookingId');
  const isTrainer = user?.role?.name === ROLES.TRAINER;
  const trainerId = await getTrainerScope(user);

  if (isTrainer && !trainerId) {
    throw appError('BOOKING_NOT_FOUND', 404, 'Booking not found');
  }

  const booking = await ClassBooking.findByPk(bookingId, {
    include: bookingIncludes(trainerId, isTrainer)
  });

  if (!booking) {
    throw appError(
      'BOOKING_NOT_FOUND',
      404,
      'Booking not found'
    );
  }

  return booking;
}

async function cancelBooking(id, userId) {
  const bookingId = validateId(id, 'bookingId');
  const cancelledBy = validateId(userId, 'userId');
  return sequelize.transaction(async (transaction) => {
    const booking = await ClassBooking.findByPk(bookingId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!booking) {
      throw appError(
        'BOOKING_NOT_FOUND',
        404,
        'Booking not found'
      );
    }

    if (booking.status !== 'booked') {
      throw appError(
        'BOOKING_ALREADY_CANCELLED',
        409,
        'Booking cannot be cancelled'
      );
    }

    booking.status = 'cancelled';
    booking.cancelledAt = new Date();
    booking.cancelledBy = cancelledBy;

    await booking.save({ transaction });
    await notificationService.bookingEvent({ bookingId, classId: booking.classId, memberId: booking.memberId, action: 'cancelled' }, transaction);

    return booking;
  });
}

module.exports = {
  createBooking,
  listBookings,
  getBooking,
  cancelBooking
};
