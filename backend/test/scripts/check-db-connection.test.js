'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { checkCollationSchema } = require('../../src/scripts/check-db-connection');

function createSequelize({ schema, tables, tokenColumns }) {
  const responses = [schema, tables, tokenColumns];
  return {
    async query() {
      return responses.shift();
    }
  };
}

async function reportCollation(configuration) {
  const messages = [];
  const originalLog = console.log;
  console.log = (message) => messages.push(message);
  try {
    await checkCollationSchema(createSequelize(configuration), 'otm_gym_dev');
  } finally {
    console.log = originalLog;
  }
  return messages;
}

test('database check confirms the standard collation and binary token columns', async () => {
  const messages = await reportCollation({
    schema: [{ charset: 'utf8mb4', collation: 'utf8mb4_general_ci' }],
    tables: [
      { name: 'auth_sessions', collation: 'utf8mb4_general_ci' },
      { name: 'roles', collation: 'utf8mb4_general_ci' },
      { name: 'staff', collation: 'utf8mb4_general_ci' },
      { name: 'users', collation: 'utf8mb4_general_ci' }
    ],
    tokenColumns: [
      { name: 'token_family', charset: 'ascii', collation: 'ascii_bin' },
      { name: 'token_hash', charset: 'ascii', collation: 'ascii_bin' }
    ]
  });

  assert.deepEqual(messages, [
    'Collation: database and application tables use utf8mb4/utf8mb4_general_ci; token columns use ascii/ascii_bin.'
  ]);
});

test('database check reports only collation differences that need attention', async () => {
  const messages = await reportCollation({
    schema: [{ charset: 'utf8mb4', collation: 'utf8mb4_0900_ai_ci' }],
    tables: [
      { name: 'auth_sessions', collation: 'utf8mb4_general_ci' },
      { name: 'roles', collation: 'utf8mb4_general_ci' },
      { name: 'staff', collation: 'utf8mb4_0900_ai_ci' },
      { name: 'users', collation: 'utf8mb4_general_ci' }
    ],
    tokenColumns: [
      { name: 'token_family', charset: 'ascii', collation: 'ascii_bin' },
      { name: 'token_hash', charset: 'utf8mb4', collation: 'utf8mb4_general_ci' }
    ]
  });

  assert.deepEqual(messages, [
    'Collation compatibility: database uses utf8mb4/utf8mb4_0900_ai_ci; table staff uses utf8mb4_0900_ai_ci; token column token_hash uses utf8mb4/utf8mb4_general_ci.'
  ]);
});
