
'use strict';

const { Op } = require('sequelize');
const { Member } = require('../models');
const { markSafeApplicationError } = require('../utils/safe-error-log');

// Create application error
function appError(code, status, message) {
  const error = new Error(message);
  error.code = code;
  error.status = status;

  return markSafeApplicationError(error);
}

// Validate member data
function validateMember(data, isUpdate = false) {
  const values = {};

  // Full Name
  if (!isUpdate || data.fullName !== undefined) {
    const fullName = String(data.fullName || '').trim();

    if (!fullName || fullName.length > 120) {
      throw appError(
        'VALIDATION_ERROR',
        400,
        'Full name is required (maximum 120 characters).'
      );
    }

    values.fullName = fullName;
  }

  // Phone
  if (!isUpdate || data.phone !== undefined) {
    const phone = String(data.phone || '').trim();

    if (!phone || phone.length > 30) {
      throw appError(
        'VALIDATION_ERROR',
        400,
        'Valid phone number is required.'
      );
    }

    values.phone = phone;
  }

  // Email
  if (data.email !== undefined) {
    const email = data.email
      ? String(data.email).trim().toLowerCase()
      : null;

    if (
      email &&
      (
        email.length > 150 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      )
    ) {
      throw appError(
        'VALIDATION_ERROR',
        400,
        'Invalid email address.'
      );
    }

    values.email = email;
  }

  // Image
  if (data.image !== undefined) {
    const image = data.image
      ? String(data.image).trim()
      : null;

    if (image && image.length > 255) {
      throw appError(
        'VALIDATION_ERROR',
        400,
        'Image URL is too long.'
      );
    }

    values.image = image;
  }

  // Status
  if (data.status !== undefined) {
    const status = String(data.status).toLowerCase();

    if (!['active', 'inactive', 'blocked'].includes(status)) {
      throw appError(
        'VALIDATION_ERROR',
        400,
        'Invalid member status.'
      );
    }

    values.status = status;
  }

  return values;
}

// Handle database errors
function handleDatabaseError(error) {
  if (error.name === 'SequelizeUniqueConstraintError') {
    throw appError(
      'DUPLICATE_MEMBER_DATA',
      409,
      'Member code or email already exists.'
    );
  }

  throw error;
}

// Search and get members
async function searchMembers(filters = {}) {
  const search =
    typeof filters.search === 'string'
      ? filters.search.trim()
      : '';

  if (search && (search.length < 2 || search.length > 100)) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Search query must be between 2 and 100 characters.'
    );
  }

  const page =
    filters.page === undefined ? 1 : Number(filters.page);

  const limit =
    filters.limit === undefined ? 10 : Number(filters.limit);

  if (!Number.isSafeInteger(page) || page < 1) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Invalid page number.'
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
      'Limit must be between 1 and 100.'
    );
  }

  const where = {};

  if (search) {
    const escapedSearch = search.replace(/[\\%_]/g, '\\$&');
    const pattern = `%${escapedSearch}%`;

    where[Op.or] = [
      { memberCode: { [Op.like]: pattern } },
      { fullName: { [Op.like]: pattern } },
      { phone: { [Op.like]: pattern } },
      { email: { [Op.like]: pattern } }
    ];
  }

  const result = await Member.findAndCountAll({
    attributes: [
      'memberId',
      'memberCode',
      'fullName',
      'phone',
      'email',
      'image',
      'status'
    ],
    where,
    distinct: true,
    limit,
    offset: (page - 1) * limit,
    order: [
      ['fullName', 'ASC'],
      ['memberId', 'ASC']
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

// Create member
async function createMember(data = {}) {
  const values = validateMember(data);

  try {
    const memberCode =
      `MB-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const member = await Member.create({
      ...values,
      memberCode,
      status: values.status || 'active'
    });

    return member;
  } catch (error) {
    handleDatabaseError(error);
  }
}

// Update member
async function updateMember(memberId, data = {}) {
  const id = Number(memberId);

  if (!Number.isSafeInteger(id) || id < 1) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Invalid member ID.'
    );
  }

  const member = await Member.findByPk(id);

  if (!member) {
    throw appError(
      'MEMBER_NOT_FOUND',
      404,
      'Member not found.'
    );
  }

  const values = validateMember(data, true);

  try {
    await member.update(values);

    return member;
  } catch (error) {
    handleDatabaseError(error);
  }
}

// Deactivate member (Soft Delete)
async function deleteMember(memberId) {
  const id = Number(memberId);

  if (!Number.isSafeInteger(id) || id < 1) {
    throw appError(
      'VALIDATION_ERROR',
      400,
      'Invalid member ID.'
    );
  }

  const member = await Member.findByPk(id);

  if (!member) {
    throw appError(
      'MEMBER_NOT_FOUND',
      404,
      'Member not found.'
    );
  }

  await member.update({
    status: 'inactive'
  });

  return {
    memberId: id,
    status: 'inactive'
  };
}

module.exports = {
  searchMembers,
  createMember,
  updateMember,
  deleteMember
};
