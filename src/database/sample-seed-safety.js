'use strict';

function assertSampleTarget(sequelize) {
  const { host, database } = sequelize.config || {};
  const cli = process.argv[1] && /(?:^|[\/\\])sequelize(?:-cli)?(?:\.js)?$/.test(process.argv[1]);
  const envIndex = process.argv.indexOf('--env');
  const cliEnv = envIndex >= 0 ? process.argv[envIndex + 1] : process.argv.find((arg) => arg.startsWith('--env='))?.slice(6) || 'development';
  if (!['development', 'test'].includes(process.env.NODE_ENV) ||
      (cli && cliEnv !== process.env.NODE_ENV) ||
      sequelize.options?.dialect !== 'mysql' ||
      !['localhost', '127.0.0.1', '::1'].includes(host) ||
      typeof database !== 'string' || !/^[a-zA-Z0-9_]+_(sample|test)$/.test(database) ||
      process.env.SAMPLE_SEED_DATABASE !== database ||
      sequelize.config?.socketPath || sequelize.options?.dialectOptions?.socketPath) {
    throw new Error('Sample loading requires an explicitly confirmed disposable local development or test database ending in _sample or _test.');
  }
}

async function verifyConnectedDatabase(sequelize, transaction) {
  const [rows] = await sequelize.query('SELECT DATABASE() AS `database`', { transaction });
  if (rows[0]?.database !== sequelize.config.database) {
    throw new Error('Connected database does not match the confirmed sample target.');
  }
}

async function rejectRollback() {
  throw new Error('Automatic sample rollback is unsupported: record ownership cannot be established safely.');
}

module.exports = { assertSampleTarget, verifyConnectedDatabase, rejectRollback };
