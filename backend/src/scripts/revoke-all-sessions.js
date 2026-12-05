'use strict';

const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const {
  getLocalDevelopmentDatabaseConfig,
  isLoopbackHost
} = require('./create-admin');

const CONFIRMATION = 'REVOKE ALL SESSIONS';
const DEVELOPMENT_DATABASE_NAME = 'otm_gym_dev';
const SAFE_TARGET_KEYS = ['environment', 'host', 'port', 'database'];

class RevocationPreflightError extends Error {
  constructor(message = 'Global session revocation was rejected before any database changes were attempted.') {
    super(message);
    this.code = 'REVOCATION_PREFLIGHT_FAILED';
  }
}

class RevocationRollbackError extends Error {
  constructor() {
    super('The global revocation transaction rolled back; no changes from this run were applied.');
    this.code = 'REVOCATION_TRANSACTION_ROLLED_BACK';
  }
}

class RevocationUncertainCommitError extends Error {
  constructor() {
    super('The commit outcome is uncertain. Do not assume whether changes were applied; inspect the database before retrying.');
    this.code = 'REVOCATION_COMMIT_OUTCOME_UNCERTAIN';
  }
}

class RevocationVerificationError extends Error {
  constructor() {
    super('The transaction committed, but verification failed. Changes may have been applied; inspect the database before retrying.');
    this.code = 'REVOCATION_VERIFICATION_FAILED';
  }
}

function parseArguments(argv = []) {
  if (argv.length === 0) {
    return { dryRun: false };
  }

  if (argv.length === 1 && argv[0] === '--dry-run') {
    return { dryRun: true };
  }

  throw new RevocationPreflightError('This command accepts no arguments or exactly --dry-run.');
}

function getRevocationTarget({
  env = require('../config/env'),
  getLocalConfig = getLocalDevelopmentDatabaseConfig
} = {}) {
  let localConfig;
  try {
    localConfig = getLocalConfig();
  } catch (error) {
    throw new RevocationPreflightError(
      'Global session revocation is allowed only in the local development environment with a loopback database host.'
    );
  }

  if (env.nodeEnv !== 'development') {
    throw new RevocationPreflightError('Global session revocation requires NODE_ENV=development.');
  }

  if (!localConfig || !isLoopbackHost(localConfig.host)) {
    throw new RevocationPreflightError('Global session revocation requires a loopback database host.');
  }

  if (!localConfig || localConfig.database !== DEVELOPMENT_DATABASE_NAME) {
    throw new RevocationPreflightError(
      `Global session revocation requires the exact database name ${DEVELOPMENT_DATABASE_NAME}.`
    );
  }

  let testDatabaseName;
  try {
    testDatabaseName = env.getDatabaseConfig('test').database;
  } catch (error) {
    throw new RevocationPreflightError('Global session revocation requires a valid, distinct TEST_DB_NAME.');
  }

  if (testDatabaseName === localConfig.database) {
    throw new RevocationPreflightError('The development database must not equal TEST_DB_NAME.');
  }

  return Object.freeze({
    environment: 'development',
    host: localConfig.host,
    port: localConfig.port,
    database: localConfig.database,
    username: localConfig.username
  });
}

async function validateConnection(sequelize, target) {
  const config = sequelize && sequelize.config;
  if (
    !sequelize ||
    typeof sequelize.query !== 'function' ||
    !config ||
    typeof config !== 'object'
  ) {
    throw new RevocationPreflightError('Unable to validate the effective database connection configuration.');
  }

  const dialect = typeof sequelize.getDialect === 'function'
    ? sequelize.getDialect()
    : config.dialect;

  const configurationMatches = config.database === target.database &&
    config.host === target.host &&
    isLoopbackHost(config.host) &&
    dialect === 'mysql' &&
    String(config.port) === String(target.port) &&
    config.username === target.username;

  if (!configurationMatches) {
    throw new RevocationPreflightError('The effective Sequelize connection does not match the guarded development target.');
  }

  let row;
  try {
    row = await sequelize.query('SELECT DATABASE() AS database_name', { plain: true });
  } catch (error) {
    throw new RevocationPreflightError('Unable to confirm the connected database.');
  }

  if (!row || row.database_name !== target.database) {
    throw new RevocationPreflightError('The connected database does not match the guarded development target.');
  }
}

function checkConfirmation(answer) {
  if (answer !== CONFIRMATION) {
    throw new RevocationPreflightError('Global session revocation cancelled.');
  }
}

async function readConfirmation({
  createInterface = () => readline.createInterface({ input: stdin, output: stdout })
} = {}) {
  const prompt = createInterface();
  try {
    checkConfirmation(await prompt.question(`Type ${CONFIRMATION} to confirm: `));
  } finally {
    prompt.close();
  }
}

function assertModels(models) {
  if (
    !models ||
    typeof models.sequelize?.transaction !== 'function' ||
    !models.User ||
    !models.AuthSession ||
    !models.Role ||
    !models.Staff
  ) {
    throw new RevocationPreflightError('The required database models are unavailable.');
  }
}

async function collectCounts(models, options = {}) {
  const counts = {};
  counts.users = await models.User.count(options);
  counts.roles = await models.Role.count(options);
  counts.staff = await models.Staff.count(options);
  counts.sessions = await models.AuthSession.count(options);
  counts.unrevokedSessions = await models.AuthSession.count({
    ...options,
    where: { revokedAt: null }
  });
  return counts;
}

async function verifyCommitted(models, before, beforeUsers) {
  const counts = await collectCounts(models);

  if (
    counts.users !== before.users ||
    counts.roles !== before.roles ||
    counts.staff !== before.staff ||
    counts.sessions !== before.sessions ||
    counts.unrevokedSessions !== 0
  ) {
    throw new RevocationVerificationError();
  }

  const currentUsers = await models.User.findAll({
    attributes: ['userId', 'authVersion'],
    order: [['userId', 'ASC']]
  });

  if (currentUsers.length !== beforeUsers.length) {
    throw new RevocationVerificationError();
  }

  const expectedVersions = new Map(
    beforeUsers.map((user) => [user.userId, user.authVersion + 1])
  );

  for (const user of currentUsers) {
    if (!expectedVersions.has(user.userId) || expectedVersions.get(user.userId) !== user.authVersion) {
      throw new RevocationVerificationError();
    }
  }

  return counts;
}

function buildDryRunSummary(counts) {
  return Object.freeze({
    dryRun: true,
    usersBefore: counts.users,
    usersAfter: counts.users,
    rolesBefore: counts.roles,
    rolesAfter: counts.roles,
    staffBefore: counts.staff,
    staffAfter: counts.staff,
    sessionsBefore: counts.sessions,
    sessionsAfter: counts.sessions,
    unrevokedSessionsBefore: counts.unrevokedSessions,
    unrevokedSessionsAfter: counts.unrevokedSessions,
    sessionsRevoked: 0,
    authVersionsUpdated: 0,
    verified: null
  });
}

async function revokeAllSessions(models, options = {}) {
  assertModels(models);

  const { dryRun = false } = options;
  if (typeof dryRun !== 'boolean') {
    throw new RevocationPreflightError('dryRun must be a boolean.');
  }

  if (dryRun) {
    return buildDryRunSummary(await collectCounts(models));
  }

  let transactionEntered = false;
  let callbackCompleted = false;
  let committed = false;
  let beforeSnapshot = null;
  let beforeUsersSnapshot = null;
  let inside;

  try {
    inside = await models.sequelize.transaction(async (transaction) => {
      transactionEntered = true;

      const before = await collectCounts(models, { transaction });
      beforeSnapshot = before;
      const users = await models.User.findAll({
        attributes: ['userId', 'authVersion'],
        transaction,
        lock: transaction.LOCK.UPDATE,
        order: [['userId', 'ASC']]
      });
      const beforeUsers = users.map(({ userId, authVersion }) => ({ userId, authVersion }));
      beforeUsersSnapshot = beforeUsers;

      for (const user of users) {
        await user.update({ authVersion: user.authVersion + 1 }, { transaction });
      }

      const revokedAt = new Date();
      const [sessionsRevoked] = await models.AuthSession.update(
        { revokedAt },
        { where: { revokedAt: null }, transaction }
      );

      callbackCompleted = true;
      return { before, beforeUsers, sessionsRevoked, authVersionsUpdated: users.length };
    });
    committed = true;
  } catch (error) {
    if (transactionEntered && !committed) {
      if (!callbackCompleted && beforeSnapshot && beforeUsersSnapshot) {
        try {
          const current = await collectCounts(models);
          const currentUsers = await models.User.findAll({
            attributes: ['userId', 'authVersion'],
            order: [['userId', 'ASC']]
          });
          const expectedVersions = new Map(
            beforeUsersSnapshot.map((user) => [user.userId, user.authVersion])
          );
          const unchanged = current.users === beforeSnapshot.users &&
            current.sessions === beforeSnapshot.sessions &&
            current.unrevokedSessions === beforeSnapshot.unrevokedSessions &&
            currentUsers.length === beforeUsersSnapshot.length &&
            currentUsers.every((user) => expectedVersions.get(user.userId) === user.authVersion);
          if (unchanged) {
            throw new RevocationRollbackError();
          }
        } catch (verificationError) {
          if (verificationError instanceof RevocationRollbackError) {
            throw verificationError;
          }
        }
      }
      throw new RevocationUncertainCommitError();
    }
    throw new RevocationPreflightError('Global session revocation failed before the transaction completed.');
  }

  let after;
  try {
    after = await verifyCommitted(models, inside.before, inside.beforeUsers);
  } catch (error) {
    if (error instanceof RevocationVerificationError) {
      throw error;
    }
    throw new RevocationVerificationError();
  }

  return Object.freeze({
    dryRun: false,
    usersBefore: inside.before.users,
    usersAfter: after.users,
    rolesBefore: inside.before.roles,
    rolesAfter: after.roles,
    staffBefore: inside.before.staff,
    staffAfter: after.staff,
    sessionsBefore: inside.before.sessions,
    sessionsAfter: after.sessions,
    unrevokedSessionsBefore: inside.before.unrevokedSessions,
    unrevokedSessionsAfter: after.unrevokedSessions,
    sessionsRevoked: inside.sessionsRevoked,
    authVersionsUpdated: inside.authVersionsUpdated,
    verified: true
  });
}

function formatTarget(target = {}) {
  const safe = {};
  for (const key of SAFE_TARGET_KEYS) {
    if (target[key] !== undefined && target[key] !== null) {
      safe[key] = target[key];
    }
  }

  return Object.keys(safe).length > 0
    ? `Target: ${Object.entries(safe).map(([key, value]) => `${key}=${value}`).join(' ')}`
    : 'Target: unavailable';
}

function formatSummary(summary) {
  const lines = [
    formatTarget(summary.target),
    `Mode: ${summary.dryRun ? 'dry run (read-only)' : 'mutation'}`,
    `Users before: ${summary.usersBefore}; after: ${summary.usersAfter}`,
    `Roles before: ${summary.rolesBefore}; after: ${summary.rolesAfter}`,
    `Staff before: ${summary.staffBefore}; after: ${summary.staffAfter}`,
    `Session records before: ${summary.sessionsBefore}; after: ${summary.sessionsAfter}`,
    `Unrevoked sessions before: ${summary.unrevokedSessionsBefore}; after: ${summary.unrevokedSessionsAfter}`
  ];

  if (summary.dryRun) {
    lines.push(`Unrevoked sessions that would be revoked: ${summary.unrevokedSessionsBefore}`);
    lines.push(`Auth versions that would be updated: ${summary.usersBefore}`);
    lines.push('No changes were applied.');
  } else {
    lines.push(`Sessions revoked: ${summary.sessionsRevoked}`);
    lines.push(`Auth versions updated: ${summary.authVersionsUpdated}`);
    lines.push(`Verification: ${summary.verified ? 'passed' : 'not completed'}`);
  }

  return `${lines.join('\n')}\n`;
}

async function main(argv = process.argv.slice(2)) {
  const { dryRun } = parseArguments(argv);
  const target = getRevocationTarget();
  const models = require('../models');

  try {
    await validateConnection(models.sequelize, target);

    let summary;
    if (dryRun) {
      summary = await revokeAllSessions(models, { dryRun: true });
    } else {
      if (!stdin.isTTY || !stdout.isTTY) {
        throw new RevocationPreflightError('Global session revocation requires an interactive terminal.');
      }
      await readConfirmation();
      summary = await revokeAllSessions(models);
    }

    stdout.write(formatSummary({ ...summary, target }));
  } finally {
    try {
      await models.sequelize.close();
    } catch (error) {
      stdout.write('Warning: the database connection could not be closed cleanly.\n');
    }
  }
}

if (require.main === module) {
  main().catch((error) => {
    let message;
    if (error instanceof RevocationPreflightError) {
      message = error.message;
    } else if (error instanceof RevocationRollbackError) {
      message = error.message;
    } else if (error instanceof RevocationUncertainCommitError) {
      message = error.message;
    } else if (error instanceof RevocationVerificationError) {
      message = error.message;
    } else {
      message = 'Global session revocation failed. Inspect the database before retrying.';
    }

    console.error(message);
    process.exitCode = 1;
  });
}

module.exports = {
  CONFIRMATION,
  DEVELOPMENT_DATABASE_NAME,
  RevocationPreflightError,
  RevocationRollbackError,
  RevocationUncertainCommitError,
  RevocationVerificationError,
  checkConfirmation,
  collectCounts,
  formatSummary,
  formatTarget,
  getRevocationTarget,
  main,
  parseArguments,
  readConfirmation,
  revokeAllSessions,
  validateConnection
};
