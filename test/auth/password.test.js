'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  MAX_PASSWORD_CHARACTERS,
  MIN_PASSWORD_CHARACTERS,
  hashPassword,
  verifyPassword
} = require('../../src/utils/password');

test('hashPassword creates an Argon2id hash that verifies', async () => {
  const password = 'correct horse battery staple';
  const passwordHash = await hashPassword(password);

  assert.match(passwordHash, /^\$argon2id\$/);
  assert.equal(await verifyPassword(password, passwordHash), true);
});

test('verifyPassword rejects an incorrect password', async () => {
  const passwordHash = await hashPassword('correct horse battery staple');

  assert.equal(await verifyPassword('incorrect password', passwordHash), false);
});

test('hashPassword uses a different random salt for each hash', async () => {
  const password = 'correct horse battery staple';
  const firstHash = await hashPassword(password);
  const secondHash = await hashPassword(password);

  assert.notEqual(firstHash, secondHash);
});

test('password utilities enforce the 8 to 128 character policy without trimming', async () => {
  await assert.rejects(() => hashPassword(), /Password must be a string/);
  await assert.rejects(
    () => hashPassword('a'.repeat(MIN_PASSWORD_CHARACTERS - 1)),
    /at least 8 characters/
  );
  await assert.doesNotReject(() => hashPassword('a'.repeat(MIN_PASSWORD_CHARACTERS)));
  await assert.doesNotReject(() => hashPassword('a'.repeat(MAX_PASSWORD_CHARACTERS)));
  await assert.rejects(
    () => hashPassword('a'.repeat(MAX_PASSWORD_CHARACTERS + 1)),
    /must not exceed 128 characters/
  );
  await assert.rejects(
    () => verifyPassword('valid password', 123),
    /Password hash must be a string/
  );
});

test('Argon2id hashes fit the users.password_hash column', async () => {
  const passwordHash = await hashPassword('correct horse battery staple');

  assert.ok(Buffer.byteLength(passwordHash, 'utf8') <= 255);
});
