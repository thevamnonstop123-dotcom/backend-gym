
'use strict';

const SAFE_ERROR_STATUSES = Object.freeze({
  ACCOUNT_ALREADY_LINKED: 409,
  ACCOUNT_CREATION_UNAVAILABLE: 500,
  ACCOUNT_NOT_FOUND: 404,
  ACCOUNT_UNAVAILABLE: 409,
  ADMIN_LIFECYCLE_UNAVAILABLE: 500,
  ADMIN_NOT_FOUND: 404,
  ADMIN_PROVISIONING_FORBIDDEN: 403,
  ADMIN_ROLE_CHANGE_FORBIDDEN: 403,
  AUTHENTICATION_REQUIRED: 401,
  AUTHENTICATION_UNAVAILABLE: 500,

  BOOKING_NOT_FOUND: 404,
  BOOKING_ALREADY_EXISTS: 409,
  BOOKING_ALREADY_CANCELLED: 409,
  CLASS_BOOKING_CLOSED: 409,
  CLASS_FULL: 409,
  MEMBER_NOT_FOUND: 404,

  ATTENDANCE_ALREADY_RECORDED: 409,
  ATTENDANCE_NOT_FOUND: 404,
  ATTENDANCE_STATUS_TRANSITION_INVALID: 409,
  ALREADY_CHECKED_IN: 409,
  NOT_CHECKED_IN: 409,
  SUBSCRIPTION_INVALID: 403,

  CLASS_NOT_FOUND: 404,
  CLASS_NOT_AVAILABLE: 409,

  CSRF_REJECTED: 403,
  EMAIL_ALREADY_EXISTS: 409,
  FORBIDDEN: 403,
  IMAGE_REQUIRED: 400,
  IMAGE_TOO_LARGE: 413,
  INVALID_CREDENTIALS: 401,
  INVALID_IMAGE: 415,
  INVALID_IMAGE_UPLOAD: 400,
  INVALID_REFRESH_TOKEN: 401,
  SESSION_REVOCATION_UNAVAILABLE: 500,
  STAFF_ACCOUNT_ASSIGNMENT_CONFLICT: 409,
  STAFF_ACCOUNT_ASSIGNMENT_UNAVAILABLE: 500,
  STAFF_ACCOUNT_REQUIRED: 409,
  STAFF_CONTACT_EMAIL_ALREADY_EXISTS: 409,
  STAFF_CREATION_UNAVAILABLE: 500,
  STAFF_IMAGE_NOT_FOUND: 404,
  STAFF_IMAGE_UNAVAILABLE: 500,
  STAFF_NOT_FOUND: 404,
  STAFF_PHONE_ALREADY_EXISTS: 409,
  STAFF_READ_UNAVAILABLE: 500,
  STAFF_ROLE_CHANGE_FORBIDDEN: 403,
  STAFF_ROLE_CHANGE_UNAVAILABLE: 500,
  STAFF_STATUS_CHANGE_FORBIDDEN: 403,
  STAFF_STATUS_CHANGE_UNAVAILABLE: 500,
  STAFF_UPDATE_UNAVAILABLE: 500,
  VALIDATION_ERROR: 400
});

const safeApplicationErrors = new WeakSet();

function markSafeApplicationError(error) {
  if (!(error instanceof Error)) {
    throw new TypeError('Safe application errors must be Error instances.');
  }

  safeApplicationErrors.add(error);

  return error;
}

function getSafeApplicationError(error) {
  if (!error || typeof error !== 'object') {
    return null;
  }

  if (error.type === 'entity.parse.failed' && error.status === 400) {
    return {
      status: 400,
      code: 'INVALID_JSON',
      message: 'Request body must contain valid JSON.'
    };
  }

  if (error.type === 'entity.too.large' && error.status === 413) {
    return {
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request body must not exceed 100 KiB.'
    };
  }

  const expectedStatus = SAFE_ERROR_STATUSES[error.code];

  if (
    !safeApplicationErrors.has(error) ||
    !Number.isInteger(expectedStatus) ||
    expectedStatus !== error.status ||
    typeof error.message !== 'string' ||
    error.message.length === 0
  ) {
    return null;
  }

  return {
    status: expectedStatus,
    code: error.code,
    message: error.message
  };
}

function logRequestError(error) {
  const safeError = getSafeApplicationError(error);

  const diagnostic = safeError
    ? {
        event: 'application_error',
        status: safeError.status,
        code: safeError.code
      }
    : {
        event: 'unexpected_error',
        status: 500,
        code: 'INTERNAL_SERVER_ERROR'
      };

  console.error('OTM Gym request error', diagnostic);

  // Development only: show original error for debugging.
  if (process.env.NODE_ENV !== 'production') {
    console.error('DEBUG ERROR:', error);
  }
}

module.exports = {
  getSafeApplicationError,
  logRequestError,
  markSafeApplicationError
};
