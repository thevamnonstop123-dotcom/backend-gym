
'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const app = require('../src/app');

let server;
let baseUrl;

test.before(async () => {
  server = http.createServer(app);

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        return reject(error);
      }

      resolve();
    });
  });
});

test('GET /api/health returns service health', async () => {
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 200);

  assert.deepEqual(await response.json(), {
    status: 'ok'
  });
});

test('unknown API routes return the standard JSON error', async () => {
  const response = await fetch(
    `${baseUrl}/api/this-route-does-not-exist`
  );

  assert.equal(response.status, 404);

  assert.deepEqual(await response.json(), {
    error: {
      code: 'NOT_FOUND',
      message:
        'No API route matches GET /api/this-route-does-not-exist.'
    }
  });
});
