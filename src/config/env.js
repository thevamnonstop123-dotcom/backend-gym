'use strict';

const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const SUPPORTED_NODE_ENVIRONMENTS = new Set(['development', 'test', 'production']);
const JWT_SECRET_PLACEHOLDERS = new Set([
  'replace_with_a_local_secret',
  'replace_with_a_private_32_byte_minimum_secret'
]);

function parseNodeEnvironment(value) {
  if (value === undefined) {
    return 'development';
  }

  if (!SUPPORTED_NODE_ENVIRONMENTS.has(value)) {
    throw new Error('NODE_ENV must be development, test, or production.');
  }

  return value;
}

function parsePort(value) {
  if (value === undefined || value === '') {
    return 3000;
  }

  if (!/^\d+$/.test(value)) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const port = Number(value);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  return port;
}

function parseDatabasePort(value) {
  const name = 'DB_PORT';
  if (value === undefined || value === '') {
    throw new Error(`${name} is required and must be an integer between 1 and 65535.`);
  }

  if (!/^\d+$/.test(value)) {
    throw new Error(`${name} must be an integer between 1 and 65535.`);
  }

  const port = Number(value);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer between 1 and 65535.`);
  }

  return port;
}

function requireValue(name) {
  const value = process.env[name];
  if (value === undefined || value.trim() === '') {
    throw new Error(`${name} is required.`);
  }

  return value;
}

function isLoopbackHost(host) {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

function getDatabasePassword(environment, host) {
  const password = process.env.DB_PASSWORD;

  if (password === undefined) {
    throw new Error('DB_PASSWORD is required for database configuration.');
  }

  if (environment === 'production' && password.trim() === '') {
    throw new Error('DB_PASSWORD must not be empty in production.');
  }

  if (password === '' && (!['development', 'test'].includes(environment) || !isLoopbackHost(host))) {
    throw new Error('An empty DB_PASSWORD is allowed only for development or test on a loopback host.');
  }

  return password;
}

function getAllowPublicKeyRetrieval(environment, host) {
  const value = process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL;

  if (value === undefined) {
    return false;
  }

  if (value !== 'true' && value !== 'false') {
    throw new Error('DB_ALLOW_PUBLIC_KEY_RETRIEVAL must be true or false.');
  }

  const allowPublicKeyRetrieval = value === 'true';
  if (allowPublicKeyRetrieval && (!['development', 'test'].includes(environment) || !isLoopbackHost(host))) {
    throw new Error('DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true is allowed only for development or test on a loopback host.');
  }

  return allowPublicKeyRetrieval;
}

const env = Object.freeze({
  nodeEnv: parseNodeEnvironment(process.env.NODE_ENV),
  port: parsePort(process.env.PORT)
});

function getDatabaseConfig(environment) {
  const databaseName = requireValue('DB_NAME');
  const testDatabaseName = process.env.TEST_DB_NAME || `${databaseName}_test`;
  const host = requireValue('DB_HOST');

  if (environment === 'test' && testDatabaseName === databaseName) {
    throw new Error('TEST_DB_NAME must be different from DB_NAME.');
  }

  const socketVariable = environment === 'test' ? 'TEST_DB_SOCKET_PATH' : environment === 'development' ? 'DB_SOCKET_PATH' : undefined;
  const socketPath = socketVariable ? process.env[socketVariable] : undefined;
  if (socketPath && (!isLoopbackHost(host) || !path.isAbsolute(socketPath))) {
    throw new Error(`${socketVariable} requires an absolute path and loopback DB_HOST.`);
  }

  return Object.freeze({
    username: requireValue('DB_USER'),
    password: getDatabasePassword(environment, host),
    database: environment === 'test' ? testDatabaseName : databaseName,
    host,
    port: parseDatabasePort(process.env.DB_PORT),
    dialect: 'mysql',
    logging: false,
    dialectOptions: {
      allowPublicKeyRetrieval: getAllowPublicKeyRetrieval(environment, host),
      supportBigNumbers: true,
      bigNumberStrings: true,
      decimalNumbers: false,
      ...(socketPath ? { socketPath } : {})
    }
  });
}

function getDatabaseEnvironment() {
  return env.nodeEnv;
}

function parseAllowedOrigins(value, environment = env.nodeEnv) {
  if (value === undefined || value === '') {
    if (environment === 'production') {
      throw new Error('CORS_ALLOWED_ORIGINS is required in production.');
    }
    return Object.freeze([]);
  }

  const origins = value.split(',');
  const seen = new Set();
  for (const origin of origins) {
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error('CORS_ALLOWED_ORIGINS must contain exact HTTP or HTTPS origins.');
    }

    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.username || parsed.password ||
      parsed.pathname !== '/' || parsed.search || parsed.hash ||
      parsed.origin !== origin || seen.has(origin) ||
      (environment === 'production' && parsed.protocol !== 'https:')
    ) {
      throw new Error('CORS_ALLOWED_ORIGINS must contain unique exact HTTP or HTTPS origins.');
    }
    seen.add(origin);
  }

  return Object.freeze(origins);
}

function getCorsConfig() {
  return Object.freeze({
    allowedOrigins: parseAllowedOrigins(process.env.CORS_ALLOWED_ORIGINS)
  });
}

function parseTokenLifetime(name, value, defaultValue) {
  const lifetime = value === undefined || value === '' ? defaultValue : value;
  const match = /^(\d+)([smhd])$/.exec(lifetime);

  if (!match || Number(match[1]) < 1) {
    throw new Error(`${name} must use a positive whole number followed by s, m, h, or d.`);
  }

  const unitsInSeconds = { s: 1, m: 60, h: 3600, d: 86400 };
  const seconds = Number(match[1]) * unitsInSeconds[match[2]];
  if (!Number.isSafeInteger(seconds)) {
    throw new Error(`${name} is too large.`);
  }

  return Object.freeze({ lifetime, seconds });
}

function getAuthConfig() {
  const jwtSecret = requireValue('JWT_SECRET');
  if (JWT_SECRET_PLACEHOLDERS.has(jwtSecret)) {
    throw new Error('JWT_SECRET must not use a documented placeholder.');
  }
  if (Buffer.byteLength(jwtSecret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be at least 32 bytes long.');
  }

  const accessToken = parseTokenLifetime(
    'JWT_ACCESS_TOKEN_LIFETIME',
    process.env.JWT_ACCESS_TOKEN_LIFETIME,
    '15m'
  );
  const refreshToken = parseTokenLifetime(
    'REFRESH_TOKEN_LIFETIME',
    process.env.REFRESH_TOKEN_LIFETIME,
    '7d'
  );

  return Object.freeze({
    jwtSecret,
    jwtIssuer: requireValue('JWT_ISSUER'),
    jwtAudience: requireValue('JWT_AUDIENCE'),
    accessTokenLifetime: accessToken.lifetime,
    refreshTokenLifetime: refreshToken.lifetime,
    refreshTokenLifetimeSeconds: refreshToken.seconds,
    refreshCookie: Object.freeze({
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: 'lax',
      path: '/api/auth',
      maxAge: refreshToken.seconds * 1000
    })
  });
}

function validateStartupConfiguration() {
  if (env.nodeEnv !== 'production') {
    return;
  }

  getDatabaseConfig(env.nodeEnv);
  getAuthConfig();
  getCorsConfig();
}

module.exports = {
  ...env,
  getAuthConfig,
  getCorsConfig,
  getDatabaseConfig,
  getDatabaseEnvironment,
  parseAllowedOrigins,
  validateStartupConfiguration
};
