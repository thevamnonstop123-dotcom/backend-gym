'use strict';

const { spawnSync } = require('node:child_process');
const { Sequelize } = require('sequelize');
const { assertDatabaseCollation } = require('../database/assert-database-collation');

async function runMigrationWithPreflight(sequelize, runCli) {
  try {
    await assertDatabaseCollation(sequelize);
  } finally {
    await sequelize.close();
  }
  return runCli();
}

async function main(args) {
  // Alternate configuration and CLI options files can select another target;
  // do not allow the preflight and CLI to inspect different databases.
  let environment = 'development';
  let environmentSpecified = false;
  const migrationArgs = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--env' || arg.startsWith('--env=')) {
      if (environmentSpecified) throw new Error('Specify exactly one migration environment.');
      environmentSpecified = true;
      environment = arg === '--env' ? args[++i] : arg.slice(6);
      if (!environment || environment.startsWith('--')) throw new Error('Specify exactly one migration environment.');
    } else if (arg === '--to') {
      if (!args[++i] || args[i].startsWith('--')) throw new Error('Missing migration target.');
      migrationArgs.push(arg, args[i]);
    } else if (arg.startsWith('--to=') || arg === '--debug') {
      migrationArgs.push(arg);
    } else {
      throw new Error('Custom CLI database configuration or option is unsupported by the guarded migration command.');
    }
  }
  const { getDatabaseConfig } = require('../config/env');
  if (!['development', 'test', 'production'].includes(environment)) throw new Error('Unsupported migration environment.');
  const config = getDatabaseConfig(environment);
  const sequelize = new Sequelize(config.database, config.username, config.password, config);
  return runMigrationWithPreflight(sequelize, () => {
    const result = spawnSync(process.execPath, [require.resolve('sequelize-cli/lib/sequelize'), 'db:migrate', '--env', environment, ...migrationArgs], { stdio: 'inherit', env: process.env });
    if (result.error) throw result.error;
    return result.status ?? 1;
  });
}

if (require.main === module) {
  main(process.argv.slice(2)).then((status) => { process.exitCode = status; }).catch((error) => {
    console.error(error.message.includes('utf8mb4_general_ci') || error.message.includes('unsupported') || error.message.includes('environment')
      ? error.message : 'Migration preflight failed. Verify the database configuration and try again.');
    process.exitCode = 1;
  });
}

module.exports = { runMigrationWithPreflight };
