'use strict';

const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const { normalizeEmail: normalize } = require('../utils/email');
const { hashPassword, validatePassword } = require('../utils/password');

class BootstrapError extends Error {}

function isLoopbackHost(host) {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

function normalizeEmail(value) {
  try {
    return normalize(value);
  } catch (error) {
    throw new BootstrapError(error.message);
  }
}

function validateAdminPassword(password) {
  try {
    validatePassword(password);
  } catch (error) {
    throw new BootstrapError(error.message);
  }
}

async function readEmail() {
  const prompt = readline.createInterface({ input: stdin, output: stdout });

  try {
    return await prompt.question('Admin email: ');
  } finally {
    prompt.close();
  }
}

function readHiddenInput(prompt) {
  return new Promise((resolve, reject) => {
    let value = '';
    const previousRawMode = stdin.isRaw;

    function restore() {
      stdin.removeListener('data', onData);
      stdin.setRawMode(previousRawMode);
      stdin.pause();
    }

    function cancel() {
      restore();
      stdout.write('\n');
      reject(new BootstrapError('Admin creation cancelled.'));
    }

    function finish() {
      restore();
      stdout.write('\n');
      resolve(value);
    }

    function onData(chunk) {
      for (const character of chunk) {
        if (character === '\u0003' || character === '\u0004') {
          cancel();
          return;
        }

        if (character === '\r' || character === '\n') {
          finish();
          return;
        }

        if (character === '\b' || character === '\u007f') {
          value = value.slice(0, -1);
          continue;
        }

        value += character;
      }
    }

    stdout.write(prompt);
    stdin.setEncoding('utf8');
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function createInitialAdmin(models, email, password) {
  const { sequelize, Role, User } = models;
  const passwordHash = await hashPassword(password);

  try {
    await sequelize.transaction(async (transaction) => {
      const adminRole = await Role.findOne({
        where: { name: 'Admin' },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!adminRole) {
        throw new BootstrapError('Admin role is missing. Run npm run db:seed first.');
      }

      const existingAdmin = await User.findOne({
        where: { roleId: adminRole.roleId },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (existingAdmin) {
        throw new BootstrapError('An Admin account already exists.');
      }

      await User.create(
        {
          roleId: adminRole.roleId,
          email,
          passwordHash,
          status: 'Active'
        },
        { transaction }
      );
    });
  } catch (error) {
    if (error instanceof BootstrapError) {
      throw error;
    }

    if (error.name === 'SequelizeUniqueConstraintError') {
      throw new BootstrapError('A user with this email already exists.');
    }

    throw new BootstrapError('Unable to create the initial Admin account. Check the local database setup and try again.');
  }
}

async function main() {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new BootstrapError('Admin creation requires an interactive terminal.');
  }

  if (process.argv.length > 2) {
    throw new BootstrapError('Admin creation does not accept command-line arguments.');
  }

  const { getDatabaseConfig, nodeEnv } = require('../config/env');
  if (nodeEnv !== 'development') {
    throw new BootstrapError('Admin creation is allowed only in the local development environment.');
  }

  const databaseConfig = getDatabaseConfig('development');
  if (!isLoopbackHost(databaseConfig.host)) {
    throw new BootstrapError('Admin creation requires a local loopback database host.');
  }

  const models = require('../models');

  try {
    const email = normalizeEmail(await readEmail());
    const password = await readHiddenInput('Admin password: ');
    const confirmation = await readHiddenInput('Confirm password: ');

    validateAdminPassword(password);
    if (password !== confirmation) {
      throw new BootstrapError('Password confirmation does not match.');
    }

    await createInitialAdmin(models, email, password);
    stdout.write('Initial Admin account created.\n');
  } finally {
    await models.sequelize.close();
  }
}

if (require.main === module) {
  main().catch((error) => {
    const message = error instanceof BootstrapError
      ? error.message
      : 'Unable to create the initial Admin account. Check the local database setup and try again.';

    console.error(message);
    process.exitCode = 1;
  });
}

module.exports = {
  createInitialAdmin,
  normalizeEmail,
  validateAdminPassword
};
