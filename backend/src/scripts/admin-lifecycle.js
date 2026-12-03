'use strict';

const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const {
  BootstrapError,
  getLocalDevelopmentDatabaseConfig,
  normalizeEmail,
  readEmail
} = require('./create-admin');

class AdminLifecycleNotFoundError extends Error {
  constructor() {
    super('No Admin account was found for that email.');
    this.code = 'ADMIN_NOT_FOUND';
  }
}

class AdminLifecycleConflictError extends Error {
  constructor() {
    super('The last eligible Admin account cannot be deactivated.');
    this.code = 'LAST_ELIGIBLE_ADMIN';
  }
}

class AdminLifecycleUnavailableError extends Error {
  constructor() {
    super('Unable to update the Admin account. Please try again later.');
    this.code = 'ADMIN_LIFECYCLE_UNAVAILABLE';
  }
}

function isEligibleAdmin(user, staffByUserId) {
  const staff = staffByUserId.get(user.userId);
  return user.status === 'Active' && (!staff || staff.status === 'Active');
}

async function changeAdminStatus(models, email, status) {
  const { sequelize, Role, User, Staff, AuthSession } = models;
  if (status !== 'Active' && status !== 'Inactive') {
    throw new TypeError('Admin status must be Active or Inactive.');
  }

  try {
    const adminRole = await Role.findOne({ where: { name: 'Admin' }, attributes: ['roleId'] });
    if (!adminRole) {
      throw new AdminLifecycleUnavailableError();
    }

    return await sequelize.transaction(async (transaction) => {
      const adminUsers = await User.findAll({
        where: { roleId: adminRole.roleId },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['userId', 'ASC']]
      });
      const lockedRole = await Role.findByPk(adminRole.roleId, {
        transaction,
        lock: transaction.LOCK.UPDATE
      });
      if (!lockedRole || lockedRole.name !== 'Admin') {
        throw new AdminLifecycleUnavailableError();
      }

      const adminUserIds = adminUsers.map((user) => user.userId);
      const staffRecords = await Staff.findAll({
        where: { userId: adminUserIds },
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['staffId', 'ASC']]
      });
      const staffByUserId = new Map(staffRecords.map((staff) => [staff.userId, staff]));
      const target = adminUsers.find((user) => user.email === email);
      if (!target) {
        throw new AdminLifecycleNotFoundError();
      }

      if (target.status === status) {
        return { email: target.email, status: target.status, changed: false };
      }

      if (status === 'Inactive') {
        const eligibleAdmins = adminUsers.filter((user) => isEligibleAdmin(user, staffByUserId));
        if (isEligibleAdmin(target, staffByUserId) && eligibleAdmins.length <= 1) {
          throw new AdminLifecycleConflictError();
        }

        await target.update(
          { status: 'Inactive', authVersion: target.authVersion + 1 },
          { transaction }
        );
        await AuthSession.update(
          { revokedAt: new Date() },
          { where: { userId: target.userId, revokedAt: null }, transaction }
        );
      } else {
        await target.update({ status: 'Active' }, { transaction });
      }

      return { email: target.email, status, changed: true };
    });
  } catch (error) {
    if (
      error instanceof AdminLifecycleNotFoundError ||
      error instanceof AdminLifecycleConflictError ||
      error instanceof AdminLifecycleUnavailableError
    ) {
      throw error;
    }
    throw new AdminLifecycleUnavailableError();
  }
}

async function readConfirmation(action) {
  const prompt = readline.createInterface({ input: stdin, output: stdout });
  const confirmation = action === 'deactivate' ? 'DEACTIVATE' : 'REACTIVATE';
  try {
    const answer = await prompt.question(`Type ${confirmation} to confirm: `);
    if (answer !== confirmation) {
      throw new BootstrapError('Admin lifecycle command cancelled.');
    }
  } finally {
    prompt.close();
  }
}

async function main(action) {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new BootstrapError('Admin lifecycle commands require an interactive terminal.');
  }
  if (!['deactivate', 'reactivate'].includes(action) || process.argv.length !== 3) {
    throw new BootstrapError('Admin lifecycle commands do not accept command-line arguments.');
  }

  getLocalDevelopmentDatabaseConfig();
  const models = require('../models');
  try {
    const email = normalizeEmail(await readEmail());
    await readConfirmation(action);
    const status = action === 'deactivate' ? 'Inactive' : 'Active';
    const result = await changeAdminStatus(models, email, status);
    stdout.write(result.changed
      ? `Admin account ${action}d successfully.\n`
      : `Admin account is already ${result.status}.\n`);
  } finally {
    await models.sequelize.close();
  }
}

if (require.main === module) {
  main(process.argv[2]).catch((error) => {
    const message = error instanceof BootstrapError ||
      error instanceof AdminLifecycleNotFoundError ||
      error instanceof AdminLifecycleConflictError
      ? error.message
      : 'Unable to update the Admin account. Check the local database setup and try again.';
    console.error(message);
    process.exitCode = 1;
  });
}

module.exports = {
  AdminLifecycleConflictError,
  AdminLifecycleNotFoundError,
  AdminLifecycleUnavailableError,
  changeAdminStatus,
  isEligibleAdmin,
  readConfirmation
};
