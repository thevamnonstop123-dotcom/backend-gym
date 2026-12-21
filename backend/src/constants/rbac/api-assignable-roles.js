'use strict';

const ROLES = require('./roles');

const API_ASSIGNABLE_ROLES = Object.freeze([
  ROLES.RECEPTIONIST,
  ROLES.TRAINER,
  ROLES.LEAD_TRAINER,
  ROLES.ACCOUNTANT
]);

function isApiAssignableRole(roleName) {
  return API_ASSIGNABLE_ROLES.includes(roleName);
}

module.exports = { API_ASSIGNABLE_ROLES, isApiAssignableRole };
