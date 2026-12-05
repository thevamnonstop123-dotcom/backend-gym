'use strict';

const multer = require('multer');
const { markSafeApplicationError } = require('../utils/safe-error-log');

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

function uploadError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return markSafeApplicationError(error);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 0, parts: 1 }
});

function uploadStaffImage(req, res, next) {
  upload.single('image')(req, res, (error) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(uploadError(413, 'IMAGE_TOO_LARGE', 'Image files must not exceed 2 MiB.'));
        return;
      }
      next(uploadError(400, 'INVALID_IMAGE_UPLOAD', 'Provide exactly one image file and no text fields.'));
      return;
    }

    if (!req.file) {
      next(uploadError(400, 'IMAGE_REQUIRED', 'An image file is required.'));
      return;
    }

    next();
  });
}

module.exports = { MAX_UPLOAD_BYTES, uploadStaffImage };
