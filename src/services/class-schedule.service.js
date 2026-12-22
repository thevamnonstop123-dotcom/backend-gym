
'use strict';

const { Op } = require('sequelize');

const {
  GymClass,
  Trainer,
  Staff
} = require('../models');

const ALLOWED_STATUSES = [
  'scheduled',
  'active',
  'completed',
  'cancelled'
];

function appError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function validateId(value, fieldName = 'ID') {
  const id = Number(value);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw appError(`${fieldName} must be a positive integer`);
  }

  return id;
}

function validateScheduleData(data, isUpdate = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw appError('Invalid schedule data');
  }

  const cleanData = {};

  if (!isUpdate || data.name !== undefined) {
    if (
      typeof data.name !== 'string' ||
      !data.name.trim() ||
      data.name.trim().length > 120
    ) {
      throw appError('Class name is required (maximum 120 characters)');
    }

    cleanData.name = data.name.trim();
  }

  if (!isUpdate || data.trainerId !== undefined) {
    cleanData.trainerId = validateId(data.trainerId, 'trainerId');
  }

  if (!isUpdate || data.startsAt !== undefined) {
    const startsAt = new Date(data.startsAt);

    if (!data.startsAt || Number.isNaN(startsAt.getTime())) {
      throw appError('Valid start date is required');
    }

    cleanData.startsAt = startsAt;
  }

  if (!isUpdate || data.endsAt !== undefined) {
    const endsAt = new Date(data.endsAt);

    if (!data.endsAt || Number.isNaN(endsAt.getTime())) {
      throw appError('Valid end date is required');
    }

    cleanData.endsAt = endsAt;
  }

  if (
    cleanData.startsAt &&
    cleanData.endsAt &&
    cleanData.startsAt >= cleanData.endsAt
  ) {
    throw appError('End time must be after start time');
  }

  if (data.capacity !== undefined || !isUpdate) {
    const capacity = Number(data.capacity ?? 20);

    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      throw appError('Capacity must be a positive integer');
    }

    cleanData.capacity = capacity;
  }

  if (data.status !== undefined) {
    if (!ALLOWED_STATUSES.includes(data.status)) {
      throw appError('Invalid class status');
    }

    cleanData.status = data.status;
  }

  if (data.location !== undefined) {
    if (
      data.location !== null &&
      (typeof data.location !== 'string' ||
        data.location.length > 100)
    ) {
      throw appError('Location must not exceed 100 characters');
    }

    cleanData.location = data.location?.trim() || null;
  }

  return cleanData;
}

const scheduleIncludes = [
  {
    model: Trainer,
    as: 'trainer',
    attributes: [
      'trainerId',
      'staffId',
      'specialty',
      'sessionRate',
      'status'
    ],
    include: [
      {
        model: Staff,
        as: 'staff',
        attributes: [
          'staffId',
          'fullName',
          'phone',
          'position',
          'status'
        ]
      }
    ]
  }
];

async function validateTrainer(trainerId) {
  const trainer = await Trainer.findOne({
    where: {
      trainerId,
      status: 'Active'
    },
    include: [
      {
        model: Staff,
        as: 'staff',
        where: {
          status: 'Active'
        },
        required: true
      }
    ]
  });

  if (!trainer) {
    throw appError('Active trainer not found', 404);
  }

  return trainer;
}

// Get all class schedules
async function getAll(filters = {}) {
  const where = {};

  if (filters.status) {
    if (!ALLOWED_STATUSES.includes(filters.status)) {
      throw appError('Invalid class status');
    }

    where.status = filters.status;
  }

  if (filters.trainerId !== undefined) {
    where.trainerId = validateId(filters.trainerId, 'trainerId');
  }

  if (filters.search) {
    const search = String(filters.search).trim();

    if (search) {
      where.name = {
        [Op.like]: `%${search}%`
      };
    }
  }

  return GymClass.findAll({
    where,
    include: scheduleIncludes,
    order: [
      ['startsAt', 'ASC'],
      ['classId', 'DESC']
    ]
  });
}

// Get active trainers
async function getTrainers() {
  return Trainer.findAll({
    where: {
      status: 'Active'
    },
    attributes: [
      'trainerId',
      'staffId',
      'specialty',
      'sessionRate',
      'status'
    ],
    include: [
      {
        model: Staff,
        as: 'staff',
        attributes: [
          'staffId',
          'fullName',
          'phone',
          'position',
          'status'
        ],
        where: {
          status: 'Active'
        },
        required: true
      }
    ],
    order: [
      [{ model: Staff, as: 'staff' }, 'fullName', 'ASC']
    ]
  });
}

// Get schedule by ID
async function getById(id) {
  const classId = validateId(id, 'classId');

  return GymClass.findByPk(classId, {
    include: scheduleIncludes
  });
}

// Create schedule
async function create(data, userId) {
  const cleanData = validateScheduleData(data);
  const createdBy = validateId(userId, 'userId');

  await validateTrainer(cleanData.trainerId);

  return GymClass.create({
    ...cleanData,
    createdBy
  });
}

// Update schedule
async function update(id, data) {
  const classId = validateId(id, 'classId');

  const gymClass = await GymClass.findByPk(classId);

  if (!gymClass) {
    return null;
  }

  const cleanData = validateScheduleData(data, true);

  if (cleanData.trainerId !== undefined) {
    await validateTrainer(cleanData.trainerId);
  }

  const newStartsAt = cleanData.startsAt || gymClass.startsAt;
  const newEndsAt = cleanData.endsAt || gymClass.endsAt;

  if (new Date(newStartsAt) >= new Date(newEndsAt)) {
    throw appError('End time must be after start time');
  }

  await gymClass.update(cleanData);

  return getById(classId);
}

// Delete schedule
async function remove(id) {
  const classId = validateId(id, 'classId');

  const gymClass = await GymClass.findByPk(classId);

  if (!gymClass) {
    return false;
  }

  await gymClass.destroy();

  return true;
}

module.exports = {
  getAll,
  getTrainers,
  getById,
  create,
  update,
  remove
};
