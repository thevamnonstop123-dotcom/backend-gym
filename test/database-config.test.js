'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const backendDirectory = path.resolve(__dirname, '..');

function loadConfiguration(overrides = {}, expression = 'config[process.env.NODE_ENV]') {
  const environment = {
    ...process.env,
    NODE_ENV: 'development',
    DB_HOST: 'localhost',
    DB_PORT: '3306',
    DB_NAME: 'otm_gym_dev',
    TEST_DB_NAME: 'otm_gym_test',
    DB_USER: 'local_user',
    DB_PASSWORD: 'local_password',
    ...overrides
  };

  for (const variable of Object.keys(overrides)) {
    if (overrides[variable] === undefined && Object.hasOwn(overrides, variable)) {
      delete environment[variable];
    }
  }

  return spawnSync(
    process.execPath,
    ['-e', `require('dotenv').config = () => ({ parsed: {} }); const config = require('./src/config/config'); console.log(JSON.stringify(${expression}));`],
    { cwd: backendDirectory, env: environment, encoding: 'utf8' }
  );
}

function readConfiguration(overrides, expression) {
  const result = loadConfiguration(overrides, expression);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test('development accepts an explicitly empty password on localhost', () => {
  const config = readConfiguration({ DB_PASSWORD: '' });

  assert.equal(config.password, '');
});

test('development preserves a non-empty password exactly', () => {
  const config = readConfiguration({ DB_PASSWORD: '  local password  ' });

  assert.equal(config.password, '  local password  ');
});

test('test accepts an explicitly empty password on localhost and stays isolated', () => {
  const config = readConfiguration({ NODE_ENV: 'test', DB_PASSWORD: '' });

  assert.equal(config.password, '');
  assert.equal(config.database, 'otm_gym_test');
});

test('an undefined password is rejected', () => {
  const result = loadConfiguration({ DB_PASSWORD: undefined });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /DB_PASSWORD is required/);
});

test('an empty password is rejected for a non-loopback host', () => {
  const result = loadConfiguration({ DB_HOST: 'mysql.example.test', DB_PASSWORD: '' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /empty DB_PASSWORD.*loopback host/);
});

test('an empty password is rejected in production', () => {
  const result = loadConfiguration({ NODE_ENV: 'production', DB_PASSWORD: '' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /must not be empty in production/);
});

test('a whitespace-only password is rejected in production', () => {
  const result = loadConfiguration({ NODE_ENV: 'production', DB_PASSWORD: '   ' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /must not be empty in production/);
});

test('production accepts a non-empty password', () => {
  const config = readConfiguration({ NODE_ENV: 'production', DB_PASSWORD: 'production_password' });

  assert.equal(config.password, 'production_password');
});

test('development configuration does not validate production password rules eagerly', () => {
  const config = readConfiguration({ DB_PASSWORD: '' }, 'config.development');

  assert.equal(config.password, '');
});

test('public key retrieval defaults to false when absent', () => {
  const config = readConfiguration({ DB_ALLOW_PUBLIC_KEY_RETRIEVAL: undefined });

  assert.equal(config.dialectOptions.allowPublicKeyRetrieval, false);
  assert.equal(config.dialectOptions.supportBigNumbers, true);
  assert.equal(config.dialectOptions.bigNumberStrings, true);
  assert.equal(config.dialectOptions.decimalNumbers, false);
});

test('development uses an optional local socket and otherwise retains TCP configuration', () => {
  const socket = readConfiguration({ DB_SOCKET_PATH: '/tmp/mysql.sock' });
  const tcp = readConfiguration({ DB_SOCKET_PATH: undefined });
  assert.equal(socket.dialectOptions.socketPath, '/tmp/mysql.sock');
  assert.equal(tcp.dialectOptions.socketPath, undefined);
  assert.equal(tcp.host, 'localhost');
  assert.equal(tcp.port, 3306);
});

test('development socket requires an absolute path and loopback host', () => {
  for (const overrides of [
    { DB_SOCKET_PATH: 'mysql.sock' },
    { DB_SOCKET_PATH: '/tmp/mysql.sock', DB_HOST: 'mysql.example.test' }
  ]) {
    const result = loadConfiguration(overrides);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /DB_SOCKET_PATH requires an absolute path and loopback DB_HOST/);
  }
});

test('development socket does not affect test or production connections', () => {
  const overrides = { DB_SOCKET_PATH: '/tmp/development.sock', TEST_DB_SOCKET_PATH: '/tmp/test.sock' };
  const testConfig = readConfiguration({ ...overrides, NODE_ENV: 'test' });
  const production = readConfiguration({ ...overrides, NODE_ENV: 'production' });
  assert.equal(testConfig.database, 'otm_gym_test');
  assert.equal(testConfig.dialectOptions.socketPath, '/tmp/test.sock');
  assert.equal(production.dialectOptions.socketPath, undefined);
});

test('development allows public key retrieval on localhost', () => {
  const config = readConfiguration({ DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true' });

  assert.equal(config.dialectOptions.allowPublicKeyRetrieval, true);
});

test('test allows public key retrieval on localhost', () => {
  const config = readConfiguration({ NODE_ENV: 'test', DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true' });

  assert.equal(config.dialectOptions.allowPublicKeyRetrieval, true);
});

test('production rejects public key retrieval', () => {
  const result = loadConfiguration({ NODE_ENV: 'production', DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /allowed only for development or test/);
});

test('a remote host rejects public key retrieval', () => {
  const result = loadConfiguration({ DB_HOST: 'mysql.example.test', DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /allowed only for development or test/);
});

test('an invalid public key retrieval value is rejected', () => {
  const result = loadConfiguration({ DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'yes' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /must be true or false/);
});

test('runtime Sequelize instance uses the isolated test configuration', () => {
  const result = spawnSync(
    process.execPath,
    ['-e', "const sequelize = require('./src/config/database'); console.log(JSON.stringify({ database: sequelize.config.database, allowPublicKeyRetrieval: sequelize.options.dialectOptions.allowPublicKeyRetrieval, supportBigNumbers: sequelize.options.dialectOptions.supportBigNumbers, bigNumberStrings: sequelize.options.dialectOptions.bigNumberStrings, decimalNumbers: sequelize.options.dialectOptions.decimalNumbers })); sequelize.close();"],
    {
      cwd: backendDirectory,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        DB_HOST: 'localhost',
        DB_PORT: '3306',
        DB_NAME: 'otm_gym_dev',
        TEST_DB_NAME: 'otm_gym_test',
        DB_USER: 'local_user',
        DB_PASSWORD: '',
        DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true'
      },
      encoding: 'utf8'
    }
  );

  assert.equal(result.status, 0, result.stderr);
  const configuration = JSON.parse(result.stdout);
  assert.equal(configuration.database, 'otm_gym_test');
  assert.equal(configuration.allowPublicKeyRetrieval, true);
  assert.equal(configuration.supportBigNumbers, true);
  assert.equal(configuration.bigNumberStrings, true);
  assert.equal(configuration.decimalNumbers, false);
});

test('Sequelize CLI configuration remains compatible and test database stays separate', () => {
  const result = spawnSync(
    process.execPath,
    ['-e', "const paths = require('./.sequelizerc'); const config = require(paths.config); console.log(JSON.stringify({ development: config.development, test: config.test }));"],
    {
      cwd: backendDirectory,
      env: {
        ...process.env,
        DB_HOST: 'localhost',
        DB_PORT: '3306',
        DB_NAME: 'otm_gym_dev',
        TEST_DB_NAME: 'otm_gym_test',
        DB_USER: 'local_user',
        DB_PASSWORD: '',
        DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true'
      },
      encoding: 'utf8'
    }
  );

  assert.equal(result.status, 0, result.stderr);
  const config = JSON.parse(result.stdout);
  assert.equal(config.development.password, '');
  assert.equal(config.test.database, 'otm_gym_test');
  assert.notEqual(config.test.database, config.development.database);
  assert.equal(config.development.dialectOptions.allowPublicKeyRetrieval, true);
});

test('test database name cannot match the development database name', () => {
  const result = loadConfiguration({ NODE_ENV: 'test', TEST_DB_NAME: 'otm_gym_dev' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /TEST_DB_NAME must be different from DB_NAME/);
});

test('explicitly empty and unsupported NODE_ENV values are rejected during configuration loading', () => {
  for (const nodeEnv of ['', 'preview']) {
    const result = loadConfiguration({ NODE_ENV: nodeEnv });

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /NODE_ENV/);
  }
});

test('invalid HTTP ports are rejected during configuration loading', () => {
  for (const port of ['0', '65536', 'not-a-port']) {
    const result = loadConfiguration({ PORT: port });

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /PORT must be an integer between 1 and 65535/);
  }
});

test('production startup validation rejects incomplete authentication and database configuration', () => {
  const expression = "(() => { require('./src/config/env').validateStartupConfiguration(); return { ok: true }; })()";
  const missingJwt = loadConfiguration({ NODE_ENV: 'production', JWT_SECRET: undefined }, expression);
  const missingDatabaseUser = loadConfiguration({ NODE_ENV: 'production', DB_USER: undefined }, expression);

  assert.notEqual(missingJwt.status, 0);
  assert.match(missingJwt.stderr, /JWT_SECRET is required/);
  assert.notEqual(missingDatabaseUser.status, 0);
  assert.match(missingDatabaseUser.stderr, /DB_USER is required/);
});

test('known JWT placeholders and invalid token lifetimes are rejected', () => {
  const validTestJwtSecret = [
    'test', 'signing', 'secret', 'that', 'is', 'longer', 'than', '32', 'bytes'
  ].join('-');
  const authEnvironment = {
    JWT_ISSUER: 'otm-gym-test',
    JWT_AUDIENCE: 'otm-gym-test-client'
  };
  const placeholder = loadConfiguration({
    ...authEnvironment,
    JWT_SECRET: 'replace_with_a_private_32_byte_minimum_secret'
  }, "require('./src/config/env').getAuthConfig()");
  const invalidLifetime = loadConfiguration({
    ...authEnvironment,
    JWT_SECRET: validTestJwtSecret,
    JWT_ACCESS_TOKEN_LIFETIME: '15minutes'
  }, "require('./src/config/env').getAuthConfig()");
  const shortSecret = loadConfiguration({
    ...authEnvironment,
    JWT_SECRET: 'too-short'
  }, "require('./src/config/env').getAuthConfig()");

  assert.notEqual(placeholder.status, 0);
  assert.match(placeholder.stderr, /JWT_SECRET must not use a documented placeholder/);
  assert.notEqual(invalidLifetime.status, 0);
  assert.match(invalidLifetime.stderr, /JWT_ACCESS_TOKEN_LIFETIME must use/);
  assert.notEqual(shortSecret.status, 0);
  assert.match(shortSecret.stderr, /JWT_SECRET must be at least 32 bytes long/);
});
