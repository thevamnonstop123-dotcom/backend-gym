'use strict';

const { hashPassword } = require('../utils/password');
const { Op } = require('sequelize');
const { markSafeApplicationError } = require('../utils/safe-error-log');
const {
  API_ASSIGNABLE_ROLES,
  isApiAssignableRole
} = require('../constants/rbac/api-assignable-roles');

class AdminProvisioningForbiddenError extends Error {
  constructor() {
    super('Admin accounts can only be created through the trusted local CLI.');
    this.status = 403;
    this.code = 'ADMIN_PROVISIONING_FORBIDDEN';
    markSafeApplicationError(this);
  }
}

class DuplicateEmailError extends Error {
  constructor() {
    super('An account with this email already exists.');
    this.status = 409;
    this.code = 'EMAIL_ALREADY_EXISTS';
    markSafeApplicationError(this);
  }
}

class RoleUnavailableError extends Error {
  constructor() {
    super('The selected role is unavailable.');
    this.status = 400;
    this.code = 'VALIDATION_ERROR';
    markSafeApplicationError(this);
  }
}

class AccountCreationUnavailableError extends Error {
  constructor() {
    super('Unable to create the account. Please try again later.');
    this.status = 500;
    this.code = 'ACCOUNT_CREATION_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

function isUniqueConstraintError(error) {
  return error?.name === 'SequelizeUniqueConstraintError';
}

async function createUserAccount({ email, password, role: roleName }, overrides = {}) {
  const authenticationModels = overrides.models || require('../models');
  const hash = overrides.hashPassword || hashPassword;
  const { Role, User } = authenticationModels;

  try {
    if (!isApiAssignableRole(roleName)) {
      throw new AdminProvisioningForbiddenError();
    }
    const role = await Role.findOne({ where: { name: roleName } });
    if (!role) {
      throw new RoleUnavailableError();
    }

    const existingUser = await User.findOne({
      where: { email },
      attributes: ['userId']
    });
    if (existingUser) {
      throw new DuplicateEmailError();
    }

    const passwordHash = await hash(password);
    const user = await User.create({
      email,
      passwordHash,
      roleId: role.roleId,
      status: 'Active',
      authVersion: 0
    });

    return {
      userId: user.userId,
      email: user.email,
      role: {
        roleId: role.roleId,
        name: role.name
      }
    };
  } catch (error) {
    if (error instanceof DuplicateEmailError || error instanceof RoleUnavailableError || error instanceof AdminProvisioningForbiddenError) {
      throw error;
    }

    if (isUniqueConstraintError(error)) {
      throw new DuplicateEmailError();
    }

    throw new AccountCreationUnavailableError();
  }
}

async function listUnlinkedUsers({ page, limit }, overrides = {}) {
  const { User, Role, Staff } = overrides.models || require('../models');
  const result = await User.findAndCountAll({
    where: {
      status: 'Active',
      '$staff.staff_id$': null
    },
    attributes: ['userId', 'email', 'status'],
    distinct: true,
    col: 'user_id',
    include: [
      {
        model: Role,
        as: 'role',
        required: true,
        attributes: ['roleId', 'name'],
        where: { name: { [Op.in]: API_ASSIGNABLE_ROLES } }
      },
      { model: Staff, as: 'staff', required: false, attributes: [] }
    ],
    order: [['userId', 'ASC']],
    limit,
    offset: (page - 1) * limit
  });

  return {
    users: result.rows.map((user) => ({
      userId: user.userId,
      email: user.email,
      status: user.status,
      role: user.role
        ? { roleId: user.role.roleId, name: user.role.name }
        : null
    })),
    pagination: {
      page,
      limit,
      total: result.count,
      totalPages: result.count === 0 ? 0 : Math.ceil(result.count / limit)
    }
  };
}

module.exports = {
  AccountCreationUnavailableError,
  AdminProvisioningForbiddenError,
  DuplicateEmailError,
  RoleUnavailableError,
  createUserAccount,
  listUnlinkedUsers
};
