
'use strict';

const { Op } = require('sequelize');
const ROLES = require('../../constants/rbac/roles');
const { getAuthConfig } = require('../../config/env');
const models = require('../../models');
const { verifyAccessToken } = require('../../utils/token');
const { markSafeApplicationError } = require('../../utils/safe-error-log');

const SYSTEM_ROLE_NAMES = new Set(Object.values(ROLES));

class AuthenticationRequiredError extends Error {
  constructor() {
    super('Authentication is required.');
    this.status = 401;
    this.code = 'AUTHENTICATION_REQUIRED';
    markSafeApplicationError(this);
  }
}

class AuthenticationUnavailableError extends Error {
  constructor() {
    super('Unable to verify authentication. Please try again later.');
    this.status = 500;
    this.code = 'AUTHENTICATION_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

function getBearerToken(authorization) {
  if (typeof authorization !== 'string') {
    return null;
  }

  const match = /^Bearer ([^\s]+)$/.exec(authorization);
  return match ? match[1] : null;
}

function createAuthenticate(dependencies = {}) {
  const authenticationModels = dependencies.models || models;
  const getConfig = dependencies.getAuthConfig || getAuthConfig;
  const verifyToken = dependencies.verifyAccessToken || verifyAccessToken;

  return async function authenticate(req, _res, next) {
    try {
      const accessToken = getBearerToken(
        req.get
          ? req.get('authorization')
          : req.headers?.authorization
      );

      if (!accessToken) {
        throw new AuthenticationRequiredError();
      }

      const authConfig = getConfig();
      let claims;

      try {
        claims = verifyToken(accessToken, authConfig);
      } catch (_error) {
        throw new AuthenticationRequiredError();
      }

      const { User, Role, Staff, AuthSession } = authenticationModels;

      const user = await User.findByPk(claims.userId, {
        attributes: ['userId', 'email', 'status', 'authVersion'],
        include: [
          {
            model: Role,
            as: 'role',
            attributes: ['roleId', 'name'],
            required: true
          },
          {
            model: Staff,
            as: 'staff',
            attributes: ['staffId', 'status'],
            required: false
          }
        ]
      });

      if (
        !user ||
        !user.role ||
        !SYSTEM_ROLE_NAMES.has(user.role.name) ||
        user.status !== 'Active' ||
        (user.staff && user.staff.status !== 'Active') ||
        user.authVersion !== claims.authVersion
      ) {
        throw new AuthenticationRequiredError();
      }

      const session = await AuthSession.findOne({
        attributes: [
          'sessionId',
          'userId',
          'tokenFamily',
          'expiresAt',
          'revokedAt'
        ],
        where: {
          userId: user.userId,
          tokenFamily: claims.tokenFamily,
          revokedAt: null,
          expiresAt: {
            [Op.gt]: new Date()
          }
        }
      });

      if (
        !session ||
        session.userId !== user.userId ||
        session.tokenFamily !== claims.tokenFamily ||
        session.revokedAt !== null ||
        !(session.expiresAt instanceof Date) ||
        session.expiresAt <= new Date()
      ) {
        throw new AuthenticationRequiredError();
      }

      req.user = {
        userId: user.userId,
        email: user.email,
        role: {
          roleId: user.role.roleId,
          name: user.role.name
        }
      };

      next();
    } catch (error) {
      next(
        error instanceof AuthenticationRequiredError
          ? error
          : new AuthenticationUnavailableError()
      );
    }
  };
}

const authenticate = createAuthenticate();

module.exports = authenticate;
module.exports.AuthenticationRequiredError =
  AuthenticationRequiredError;
module.exports.AuthenticationUnavailableError =
  AuthenticationUnavailableError;
module.exports.createAuthenticate = createAuthenticate;
module.exports.getBearerToken = getBearerToken;
