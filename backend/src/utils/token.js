'use strict';

const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');

function generateRefreshToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function isRefreshToken(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}

function hashRefreshToken(refreshToken) {
  if (typeof refreshToken !== 'string' || refreshToken.length === 0) {
    throw new TypeError('Refresh token must be a non-empty string.');
  }

  return crypto.createHash('sha256').update(refreshToken, 'utf8').digest('hex');
}

function generateTokenFamily() {
  return crypto.randomUUID();
}

function createAccessToken({ userId, authVersion, tokenFamily }, config) {
  return jwt.sign(
    { authVersion, tokenFamily },
    config.jwtSecret,
    {
      algorithm: 'HS256',
      subject: String(userId),
      expiresIn: config.accessTokenLifetime,
      issuer: config.jwtIssuer,
      audience: config.jwtAudience
    }
  );
}

function verifyAccessToken(accessToken, config) {
  if (typeof accessToken !== 'string' || accessToken.length === 0) {
    throw new TypeError('Access token must be a non-empty string.');
  }

  const claims = jwt.verify(accessToken, config.jwtSecret, {
    algorithms: ['HS256'],
    issuer: config.jwtIssuer,
    audience: config.jwtAudience
  });

  if (
    typeof claims.sub !== 'string' || !/^(?:0|[1-9]\d*)$/.test(claims.sub) ||
    !Number.isSafeInteger(claims.authVersion) || claims.authVersion < 0 ||
    typeof claims.tokenFamily !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(claims.tokenFamily)
  ) {
    throw new TypeError('Access token claims are invalid.');
  }

  return {
    userId: Number(claims.sub),
    authVersion: claims.authVersion,
    tokenFamily: claims.tokenFamily
  };
}

module.exports = {
  createAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  generateTokenFamily,
  hashRefreshToken,
  isRefreshToken
};
