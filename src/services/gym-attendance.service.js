
'use strict';

const { Op } = require('sequelize');

const {
  sequelize,
  GymMemberAttendance,
  Member,
  Subscription
} = require('../models');

const {
  markSafeApplicationError
} = require('../utils/safe-error-log');

const GYM_TIME_ZONE_OFFSET = '+06:30';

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

function escapeLikePattern(value) {
  return value.replace(/[!%_]/g, '!$&');
}

// Check subscription validity
async function hasValidSubscription(memberId, now, transaction) {
  const dateConditions = [
    {
      [Op.or]: [
        { start_date: null },
        { start_date: { [Op.lte]: now } }
      ]
    },
    {
      [Op.or]: [
        { end_date: null },
        { end_date: { [Op.gte]: now } }
      ]
    }
  ];

  const activeSubscription = await Subscription.findOne({
    where: {
      member_id: memberId,
      status: 'active',
      [Op.and]: dateConditions
    },
    transaction,
    order: [['subscription_id', 'DESC']]
  });

  if (activeSubscription) {
    return true;
  }

  const trialSubscription = await Subscription.findOne({
    where: {
      member_id: memberId,
      status: 'trialing',
      trial_ends_at: {
        [Op.gte]: now
      },
      [Op.and]: dateConditions
    },
    transaction,
    order: [['subscription_id', 'DESC']]
  });

  return Boolean(trialSubscription);
}

// Check In
async function checkIn(memberId, userId) {
  memberId = validateId(memberId, 'memberId');
  userId = validateId(userId, 'userId');

  return sequelize.transaction(async (transaction) => {
    const member = await Member.findByPk(memberId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!member || member.status !== 'active') {
      throw appError(
        'MEMBER_NOT_FOUND',
        404,
        'Active member not found'
      );
    }

    const now = new Date();

    const validSubscription = await hasValidSubscription(
      memberId,
      now,
      transaction
    );

    if (!validSubscription) {
      throw appError(
        'SUBSCRIPTION_INVALID',
        403,
        'Member does not have a valid subscription'
      );
    }

    const existing = await GymMemberAttendance.findOne({
      where: {
        memberId,
        checkOutAt: null
      },
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (existing) {
      throw appError(
        'ALREADY_CHECKED_IN',
        409,
        'Member is already checked in'
      );
    }

    return GymMemberAttendance.create(
      {
        memberId,
        checkedInBy: userId,
        checkInAt: now,
        checkOutAt: null
      },
      { transaction }
    );
  });
}

// Check Out
async function checkOut(memberId, userId) {
  memberId = validateId(memberId, 'memberId');
  userId = validateId(userId, 'userId');

  return sequelize.transaction(async (transaction) => {
    const member = await Member.findByPk(memberId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!member) {
      throw appError(
        'MEMBER_NOT_FOUND',
        404,
        'Member not found'
      );
    }

    const attendance = await GymMemberAttendance.findOne({
      where: {
        memberId,
        checkOutAt: null
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
      order: [['checkInAt', 'DESC']]
    });

    if (!attendance) {
      throw appError(
        'NOT_CHECKED_IN',
        409,
        'Member is not currently checked in'
      );
    }

    attendance.checkOutAt = new Date();
    attendance.checkedOutBy = userId;

    await attendance.save({ transaction });

    return attendance;
  });
}

// Member fields allowed in attendance responses
const memberResponseAttributes = [
  ['member_id', 'memberId'],
  ['member_code', 'memberCode'],
  ['full_name', 'fullName'],
  'image',
  'status'
];

// List Attendances with Pagination and Search
async function listAttendances(filters = {}) {
  const where = {};

  // Pagination
  const page = filters.page === undefined ? 1 : Number(filters.page);
  const limit = filters.limit === undefined ? 10 : Number(filters.limit);

  if (!Number.isSafeInteger(page) || page < 1) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Invalid page number'
    );
  }

  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Limit must be between 1 and 100'
    );
  }

  const offset = (page - 1) * limit;

  // Member ID filter
  if (filters.memberId !== undefined) {
    where.memberId = validateId(filters.memberId, 'memberId');
  }

  // Date filter
  if (filters.date !== undefined) {
    if (
      typeof filters.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(filters.date) ||
      Number.isNaN(Date.parse(`${filters.date}T00:00:00.000Z`)) ||
      new Date(`${filters.date}T00:00:00.000Z`)
        .toISOString()
        .slice(0, 10) !== filters.date
    ) {
      throw appError(
        'VALIDATION_ERROR',
        400,
        'Invalid attendance date'
      );
    }

    // Asia/Yangon uses UTC+06:30. Convert local midnight boundaries to UTC
    // instants so the timestamp filter matches the Class Attendance date.
    const start = new Date(`${filters.date}T00:00:00${GYM_TIME_ZONE_OFFSET}`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    where.checkInAt = {
      [Op.gte]: start,
      [Op.lt]: end
    };
  }

  // Member search
  const search =
    typeof filters.search === 'string'
      ? filters.search.trim()
      : '';

  if (search.length > 100) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Search query is too long'
    );
  }

  const memberInclude = {
    model: Member,
    as: 'member',
    attributes: memberResponseAttributes,
    required: Boolean(search)
  };

  if (search) {
    const literalSearch = escapeLikePattern(search);
    const pattern = sequelize.escape(`%${literalSearch}%`);
    const queryGenerator = sequelize.dialect.queryGenerator;
    const memberAlias = queryGenerator.quoteIdentifier('member');
    const memberCodeColumn =
      queryGenerator.quoteIdentifier('member_code');
    const fullNameColumn =
      queryGenerator.quoteIdentifier('full_name');

    memberInclude.where = {
      [Op.or]: [
        sequelize.literal(
          `${memberAlias}.${memberCodeColumn} LIKE ${pattern} ESCAPE '!'`
        ),
        sequelize.literal(
          memberAlias + '.' + fullNameColumn + ' LIKE ' + pattern + " ESCAPE '!'"
        )
      ]
    };
  }

  // Database query
  const result = await GymMemberAttendance.findAndCountAll({
    where,
    include: [memberInclude],
    distinct: true,
    limit,
    offset,
    order: [['checkInAt', 'DESC']]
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

// Get Single Attendance
async function getAttendance(id) {
  const attendanceId = validateId(id, 'attendanceId');

  const attendance = await GymMemberAttendance.findByPk(
    attendanceId,
    {
      include: [
        {
          model: Member,
          as: 'member',
          attributes: memberResponseAttributes
        }
      ]
    }
  );

  if (!attendance) {
    throw appError(
      'ATTENDANCE_NOT_FOUND',
      404,
      'Attendance not found'
    );
  }

  return attendance;
}

module.exports = {
  checkIn,
  checkOut,
  listAttendances,
  getAttendance
};
