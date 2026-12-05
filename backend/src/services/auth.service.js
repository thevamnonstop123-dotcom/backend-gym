'use strict';

const { getAuthConfig } = require('../config/env');
const { DUMMY_PASSWORD_HASH, verifyPassword } = require('../utils/password');
const { markSafeApplicationError } = require('../utils/safe-error-log');
const {
  createAccessToken,
  generateRefreshToken,
  generateTokenFamily,
  hashRefreshToken,
  isRefreshToken
} = require('../utils/token');

class AuthenticationError extends Error {
  constructor() {
    super('Invalid email or password.');
    this.status = 401;
    this.code = 'INVALID_CREDENTIALS';
    markSafeApplicationError(this);
  }
}

class AuthenticationUnavailableError extends Error {
  constructor() {
    super('Unable to complete sign in. Please try again later.');
    this.status = 500;
    this.code = 'AUTHENTICATION_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

class RefreshAuthenticationError extends Error {
  constructor(cookieOptions) {
    super('Invalid refresh token.');
    this.status = 401;
    this.code = 'INVALID_REFRESH_TOKEN';
    markSafeApplicationError(this);
    this.cookieOptions = cookieOptions;
  }
}

class SessionRevocationUnavailableError extends Error {
  constructor() {
    super('Unable to end the session. Please try again later.');
    this.status = 500;
    this.code = 'SESSION_REVOCATION_UNAVAILABLE';
    markSafeApplicationError(this);
  }
}

function getDependencies(overrides) {
  const models = overrides.models || require('../models');
  const token = overrides.token || {
    createAccessToken,
    generateRefreshToken,
    generateTokenFamily,
    hashRefreshToken,
    isRefreshToken
  };

  return {
    models,
    verifyPassword: overrides.verifyPassword || verifyPassword,
    token,
    authConfig: overrides.authConfig || getAuthConfig()
  };
}

function createSafeUser(user, role) {
  return {
    userId: user.userId,
    email: user.email,
    role: {
      roleId: role.roleId,
      name: role.name
    }
  };
}

async function login({ email, password }, overrides = {}) {
  try {
    const { models, verifyPassword: verify, token, authConfig } = getDependencies(overrides);
    const { sequelize, User, Role, Staff, AuthSession } = models;

    return await sequelize.transaction(async (transaction) => {
      const user = await User.scope('withPasswordHash').findOne({
        where: { email },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      const passwordHash = user ? user.passwordHash : DUMMY_PASSWORD_HASH;
      const passwordMatches = await verify(password, passwordHash);
      if (!user || !passwordMatches) {
        throw new AuthenticationError();
      }

      const role = await Role.findByPk(user.roleId, {
        transaction,
        lock: transaction.LOCK.UPDATE
      });
      const staff = await Staff.findOne({
        where: { userId: user.userId },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!role || user.status !== 'Active' || (staff && staff.status !== 'Active')) {
        throw new AuthenticationError();
      }

      const refreshToken = token.generateRefreshToken();
      const tokenFamily = token.generateTokenFamily();
      const expiresAt = new Date(
        Date.now() + authConfig.refreshTokenLifetimeSeconds * 1000
      );

      await AuthSession.create(
        {
          userId: user.userId,
          tokenHash: token.hashRefreshToken(refreshToken),
          tokenFamily,
          expiresAt
        },
        { transaction }
      );

      return {
        accessToken: token.createAccessToken(
          {
            userId: user.userId,
            authVersion: user.authVersion,
            tokenFamily
          },
          authConfig
        ),
        refreshToken,
        cookieOptions: authConfig.refreshCookie,
        user: createSafeUser(user, role)
      };
    });
  } catch (error) {
    if (error instanceof AuthenticationError) {
      throw error;
    }

    throw new AuthenticationUnavailableError();
  }
}

async function refresh(refreshToken, overrides = {}) {
  try {
    const { models, token, authConfig } = getDependencies(overrides);
    const { sequelize, User, Role, Staff, AuthSession } = models;

    if (!token.isRefreshToken(refreshToken)) {
      throw new RefreshAuthenticationError(authConfig.refreshCookie);
    }

    const submittedTokenHash = token.hashRefreshToken(refreshToken);
    const candidateSession = await AuthSession.findOne({
      attributes: ['userId'],
      where: { tokenHash: submittedTokenHash }
    });
    if (!candidateSession) {
      throw new RefreshAuthenticationError(authConfig.refreshCookie);
    }

    let reuseDetected = false;
    const result = await sequelize.transaction(async (transaction) => {
      const now = new Date();
      const user = await User.findByPk(candidateSession.userId, {
        transaction,
        lock: transaction.LOCK.UPDATE
      });
      if (!user) {
        throw new RefreshAuthenticationError(authConfig.refreshCookie);
      }

      const role = await Role.findByPk(user.roleId, {
        transaction,
        lock: transaction.LOCK.UPDATE
      });
      const staff = await Staff.findOne({
        where: { userId: user.userId },
        transaction,
        lock: transaction.LOCK.UPDATE
      });
      const session = await AuthSession.scope('withTokenHash').findOne({
        where: { tokenHash: submittedTokenHash },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!session) {
        throw new RefreshAuthenticationError(authConfig.refreshCookie);
      }

      if (session.revokedAt !== null) {
        if (session.replacedBySessionId !== null) {
          await AuthSession.update(
            { revokedAt: now },
            {
              where: {
                userId: session.userId,
                tokenFamily: session.tokenFamily,
                revokedAt: null
              },
              transaction
            }
          );
          reuseDetected = true;
          return null;
        }

        throw new RefreshAuthenticationError(authConfig.refreshCookie);
      }

      if (!(session.expiresAt instanceof Date) || session.expiresAt <= now) {
        throw new RefreshAuthenticationError(authConfig.refreshCookie);
      }

      if (!role || user.status !== 'Active' || (staff && staff.status !== 'Active')) {
        throw new RefreshAuthenticationError(authConfig.refreshCookie);
      }

      const nextRefreshToken = token.generateRefreshToken();
      const expiresAt = new Date(Date.now() + authConfig.refreshTokenLifetimeSeconds * 1000);
      const replacementSession = await AuthSession.create(
        {
          userId: user.userId,
          tokenHash: token.hashRefreshToken(nextRefreshToken),
          tokenFamily: session.tokenFamily,
          expiresAt
        },
        { transaction }
      );

      await session.update(
        {
          revokedAt: now,
          replacedBySessionId: replacementSession.sessionId
        },
        { transaction }
      );

      return {
        accessToken: token.createAccessToken(
          {
            userId: user.userId,
            authVersion: user.authVersion,
            tokenFamily: session.tokenFamily
          },
          authConfig
        ),
        refreshToken: nextRefreshToken,
        cookieOptions: authConfig.refreshCookie,
        user: createSafeUser(user, role)
      };
    });

    if (reuseDetected) {
      throw new RefreshAuthenticationError(authConfig.refreshCookie);
    }

    return result;
  } catch (error) {
    if (error instanceof RefreshAuthenticationError) {
      throw error;
    }

    throw new AuthenticationUnavailableError();
  }
}

async function logout(refreshToken, overrides = {}) {
  try {
    const { models, token, authConfig } = getDependencies(overrides);
    const { sequelize, User, AuthSession } = models;

    if (!token.isRefreshToken(refreshToken)) {
      return { cookieOptions: authConfig.refreshCookie };
    }

    const tokenHash = token.hashRefreshToken(refreshToken);
    const candidateSession = await AuthSession.findOne({
      attributes: ['userId', 'tokenFamily'],
      where: { tokenHash }
    });
    if (!candidateSession) {
      return { cookieOptions: authConfig.refreshCookie };
    }

    await sequelize.transaction(async (transaction) => {
      const user = await User.findByPk(candidateSession.userId, {
        transaction,
        lock: transaction.LOCK.UPDATE
      });
      if (!user) {
        return;
      }

      const session = await AuthSession.scope('withTokenHash').findOne({
        where: { tokenHash },
        transaction,
        lock: transaction.LOCK.UPDATE
      });
      if (!session) {
        return;
      }

      await AuthSession.update(
        { revokedAt: new Date() },
        {
          where: {
            userId: session.userId,
            tokenFamily: session.tokenFamily,
            revokedAt: null
          },
          transaction
        }
      );
    });

    return { cookieOptions: authConfig.refreshCookie };
  } catch (_error) {
    throw new SessionRevocationUnavailableError();
  }
}

async function logoutAll(userId, overrides = {}) {
  try {
    const { models, authConfig } = getDependencies(overrides);
    const { sequelize, User, AuthSession } = models;

    await sequelize.transaction(async (transaction) => {
      const user = await User.findByPk(userId, {
        transaction,
        lock: transaction.LOCK.UPDATE
      });
      if (!user) {
        throw new Error('Authenticated user no longer exists.');
      }

      await AuthSession.update(
        { revokedAt: new Date() },
        {
          where: { userId: user.userId, revokedAt: null },
          transaction
        }
      );
      await user.update(
        { authVersion: user.authVersion + 1 },
        { transaction }
      );
    });

    return { cookieOptions: authConfig.refreshCookie };
  } catch (_error) {
    throw new SessionRevocationUnavailableError();
  }
}

module.exports = {
  AuthenticationError,
  AuthenticationUnavailableError,
  RefreshAuthenticationError,
  SessionRevocationUnavailableError,
  login,
  logout,
  logoutAll,
  refresh
};
