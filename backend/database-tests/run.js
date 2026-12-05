'use strict';

const path = require('node:path');
const { spawnSync } = require('node:child_process');

if (process.env.NODE_ENV !== undefined && process.env.NODE_ENV !== 'test') {
  console.error('Database integration tests require NODE_ENV=test.');
  process.exitCode = 1;
} else {
  process.env.NODE_ENV = 'test';

  const result = spawnSync(
    process.execPath,
    ['--test', path.join(__dirname, 'database.integration.js')],
    {
      env: process.env,
      stdio: 'inherit'
    }
  );

  if (result.error) {
    console.error('Database integration tests could not be started.');
    process.exitCode = 1;
  } else {
    process.exitCode = result.status ?? 1;
  }
}
