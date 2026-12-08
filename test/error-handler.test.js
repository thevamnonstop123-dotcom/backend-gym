'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const express = require('express');
const errorHandler = require('../src/middleware/error/error-handler');
const { validateLogin } = require('../src/validators/auth.validator');

function responseRecorder() {
  const calls = {};
  return {
    status(status) {
      calls.status = status;
      return this;
    },
    json(body) {
      calls.body = body;
      return this;
    },
    calls
  };
}

test('unexpected errors use a generic response and sanitized diagnostic metadata', () => {
  const originalConsoleError = console.error;
  const logged = [];
  const marker = 'sensitive-error-marker';
  console.error = (...arguments_) => logged.push(arguments_);

  try {
    const response = responseRecorder();
    errorHandler(new Error(`${marker} /private/internal/path`), {}, response, () => {});

    assert.deepEqual(response.calls, {
      status: 500,
      body: {
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An unexpected error occurred.'
        }
      }
    });
    assert.equal(JSON.stringify(logged).includes(marker), false);
    assert.equal(logged.some((entry) => entry[0] instanceof Error), false);
  } finally {
    console.error = originalConsoleError;
  }
});

test('unexpected errors with recognized code and status do not expose their message', () => {
  const originalConsoleError = console.error;
  const logged = [];
  const marker = 'synthetic-sensitive-error-marker';
  console.error = (...arguments_) => logged.push(arguments_);

  try {
    const error = new Error(marker);
    error.status = 400;
    error.code = 'VALIDATION_ERROR';
    const response = responseRecorder();
    errorHandler(error, {}, response, () => {});

    assert.deepEqual(response.calls, {
      status: 500,
      body: {
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An unexpected error occurred.'
        }
      }
    });
    assert.equal(JSON.stringify(logged).includes(marker), false);
  } finally {
    console.error = originalConsoleError;
  }
});

test('known application validation errors preserve their existing status, code, and message', () => {
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    const response = responseRecorder();
    let validationError;
    validateLogin({ body: null }, {}, (error) => { validationError = error; });
    errorHandler(validationError, {}, response, () => {});

    assert.deepEqual(response.calls, {
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request body must be an object.'
        }
      }
    });
  } finally {
    console.error = originalConsoleError;
  }
});

test('known JSON parser failures return bounded safe client errors without reflecting parser details', () => {
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    for (const [type, status, code, message] of [
      ['entity.parse.failed', 400, 'INVALID_JSON', 'Request body must contain valid JSON.'],
      ['entity.too.large', 413, 'PAYLOAD_TOO_LARGE', 'Request body must not exceed 100 KiB.']
    ]) {
      const response = responseRecorder();
      errorHandler({ type, status, message: 'untrusted parser detail' }, {}, response, () => {});
      assert.deepEqual(response.calls, { status, body: { error: { code, message } } });
    }
  } finally {
    console.error = originalConsoleError;
  }
});

test('Express JSON body limits return a safe 413 before a route handler executes', async () => {
  const originalConsoleError = console.error;
  console.error = () => {};
  const app = express();
  let reachedHandler = false;
  app.use(express.json({ limit: '10b' }));
  app.post('/', (_req, res) => { reachedHandler = true; res.status(200).end(); });
  app.use(errorHandler);
  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(0, '127.0.0.1');
    instance.once('listening', () => resolve(instance));
    instance.once('error', reject);
  });
  try {
    const response = await new Promise((resolve, reject) => {
      const payload = JSON.stringify({ value: 'more than ten bytes' });
      const request = http.request({
        host: '127.0.0.1', port: server.address().port, method: 'POST', path: '/',
        headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) }
      }, (result) => {
        let body = '';
        result.on('data', (chunk) => { body += chunk; });
        result.on('end', () => resolve({ status: result.statusCode, body: JSON.parse(body) }));
      });
      request.on('error', reject);
      request.end(payload);
    });
    assert.equal(reachedHandler, false);
    assert.deepEqual(response, {
      status: 413,
      body: { error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body must not exceed 100 KiB.' } }
    });
  } finally {
    console.error = originalConsoleError;
    await new Promise((resolve) => server.close(resolve));
  }
});
