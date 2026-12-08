'use strict';

const argon2 = require('argon2');

const MIN_PASSWORD_CHARACTERS = 8;
const MAX_PASSWORD_CHARACTERS = 128;
const ARGON2_OPTIONS = Object.freeze({
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32
});
// Non-secret fixed material used only when a login email does not exist.
// Its encoded parameters match ARGON2_OPTIONS so unknown-account requests
// perform comparable password-verification work without per-request hashing.
const DUMMY_PASSWORD_HASH = '$argon2id$v=19$m=19456,t=2,p=1$Gt7FbOmdSm758hlVm2luDQ$LzZeCIgHIzJfRDKW4K6ZCtI/xkayPPYsdeOMiuqSnv8';

function validatePassword(password) {
  if (typeof password !== 'string') {
    throw new TypeError('Password must be a string.');
  }

  const characterCount = Array.from(password).length;
  if (characterCount < MIN_PASSWORD_CHARACTERS) {
    throw new RangeError(`Password must be at least ${MIN_PASSWORD_CHARACTERS} characters.`);
  }

  if (characterCount > MAX_PASSWORD_CHARACTERS) {
    throw new RangeError(`Password must not exceed ${MAX_PASSWORD_CHARACTERS} characters.`);
  }
}

function validatePasswordHash(passwordHash) {
  if (typeof passwordHash !== 'string') {
    throw new TypeError('Password hash must be a string.');
  }

  if (passwordHash.length === 0) {
    throw new RangeError('Password hash must not be empty.');
  }
}

async function hashPassword(password) {
  validatePassword(password);
  return argon2.hash(password, ARGON2_OPTIONS);
}

async function verifyPassword(password, passwordHash) {
  validatePassword(password);
  validatePasswordHash(passwordHash);

  try {
    return await argon2.verify(passwordHash, password);
  } catch {
    return false;
  }
}

module.exports = {
  ARGON2_OPTIONS,
  DUMMY_PASSWORD_HASH,
  MAX_PASSWORD_CHARACTERS,
  MIN_PASSWORD_CHARACTERS,
  hashPassword,
  validatePassword,
  verifyPassword
};
