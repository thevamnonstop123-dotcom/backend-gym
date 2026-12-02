'use strict';

const { hashPassword } = require('../utils/password');

class DuplicateEmailError extends Error {
  constructor() {
    super('An account with this email already exists.');
    this.status = 409;
    this.code = 'EMAIL_ALREADY_EXISTS';
  }
}

class RoleUnavailableError extends Error {
  constructor() {
    super('The selected role is unavailable.');
    this.status = 400;
    this.code = 'VALIDATION_ERROR';
  }
}

class AccountCreationUnavailableError extends Error {
  constructor() {
    super('Unable to create the account. Please try again later.');
    this.status = 500;
    this.code = 'ACCOUNT_CREATION_UNAVAILABLE';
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
    if (error instanceof DuplicateEmailError || error instanceof RoleUnavailableError) {
      throw error;
    }

    if (isUniqueConstraintError(error)) {
      throw new DuplicateEmailError();
    }

    throw new AccountCreationUnavailableError();
  }
}

module.exports = {
  AccountCreationUnavailableError,
  DuplicateEmailError,
  RoleUnavailableError,
  createUserAccount
};
