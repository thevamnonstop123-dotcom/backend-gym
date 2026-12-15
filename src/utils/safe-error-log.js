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
  CSRF_REJECTED: 403,
  EMAIL_ALREADY_EXISTS: 409,
  FORBIDDEN: 403,
  IMAGE_REQUIRED: 400,
  IMAGE_TOO_LARGE: 413,
  INVALID_CREDENTIALS: 401,
  INVALID_IMAGE: 415,
  INVALID_IMAGE_UPLOAD: 400,
  INVALID_REFRESH_TOKEN: 401,
  MEMBERSHIP_PLAN_NOT_FOUND: 404,
  MEMBERSHIP_PLAN_READ_UNAVAILABLE: 500,
  MEMBERSHIP_PLAN_CREATION_UNAVAILABLE: 500,
  MEMBERSHIP_PLAN_UPDATE_UNAVAILABLE: 500,
  MEMBERSHIP_PLAN_MATERIAL_CHANGE_FORBIDDEN: 409,
  DAILY_PASS_NOT_FOUND: 404,
  DAILY_PASS_READ_UNAVAILABLE: 500,
  DAILY_PASS_CREATION_UNAVAILABLE: 500,
  DAILY_PASS_TIER_ALREADY_EXISTS: 409,
  PROMOTION_NOT_FOUND: 404,
  PROMOTION_READ_UNAVAILABLE: 500,
  PROMOTION_WRITE_UNAVAILABLE: 500,
  PROMOTION_CODE_ALREADY_EXISTS: 409,
  PROMOTION_CODE_IMMUTABLE: 409,
  DAILY_PASS_UPDATE_UNAVAILABLE: 500,
  DAILY_PASS_MATERIAL_CHANGE_FORBIDDEN: 409,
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
  VALIDATION_ERROR: 400,
  EQUIPMENT_CREATE_UNAVAILABLE: 500,
  EQUIPMENT_DELETE_UNAVAILABLE: 500,
  EQUIPMENT_NOT_FOUND: 404,
  EQUIPMENT_READ_UNAVAILABLE: 500,
  EQUIPMENT_UPDATE_UNAVAILABLE: 500,
  EXPENSE_CATEGORY_DELETE_UNAVAILABLE: 500,
  EXPENSE_CATEGORY_IN_USE: 409,
  EXPENSE_CATEGORY_NAME_EXISTS: 409,
  EXPENSE_CATEGORY_NOT_FOUND: 404,
  EXPENSE_CATEGORY_READ_UNAVAILABLE: 500,
  EXPENSE_CATEGORY_WRITE_UNAVAILABLE: 500,
  EXPENSE_DELETE_UNAVAILABLE: 500,
  EXPENSE_NOT_FOUND: 404,
  EXPENSE_READ_UNAVAILABLE: 500,
  EXPENSE_REPORT_UNAVAILABLE: 500,
  EXPENSE_WRITE_UNAVAILABLE: 500,
  INVALID_EXPENSE_CATEGORY: 400,
  FINANCIAL_REPORT_UNAVAILABLE: 500,
  PAYMENT_REPORT_UNAVAILABLE: 500,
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
    !Number.isInteger(expectedStatus) || expectedStatus !== error.status ||
    typeof error.message !== 'string' || error.message.length === 0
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
    ? { event: 'application_error', status: safeError.status, code: safeError.code }
    : { event: 'unexpected_error', status: 500, code: 'INTERNAL_SERVER_ERROR' };

  console.error('OTM Gym request error', diagnostic);
}

module.exports = {
  getSafeApplicationError,
  logRequestError,
  markSafeApplicationError
};
