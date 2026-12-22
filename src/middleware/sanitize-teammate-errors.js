'use strict';

// Imported controllers sometimes serialize raw unexpected errors directly.
module.exports = function sanitizeTeammateErrors(_req, res, next) {
  const sendJson = res.json;
  res.json = function safeJson(body) {
    if (res.statusCode >= 500 && body && typeof body === 'object' && !Array.isArray(body)) {
      body = { ...body };
      if (Object.hasOwn(body, 'message')) body.message = 'An unexpected error occurred.';
      if (Object.hasOwn(body, 'error')) {
        body.error = body.error && typeof body.error === 'object' && !Array.isArray(body.error)
          ? { ...body.error, message: 'An unexpected error occurred.' }
          : 'An unexpected error occurred.';
      }
    }
    return sendJson.call(this, body);
  };
  next();
};
