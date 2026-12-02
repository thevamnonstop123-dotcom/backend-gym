'use strict';

const {
  RefreshAuthenticationError,
  login: authenticate,
  logout: revokeSession,
  logoutAll: revokeAllSessions,
  refresh: refreshAuthentication
} = require('../services/auth.service');

function getRefreshTokenFromCookie(cookieHeader) {
  if (typeof cookieHeader !== 'string') {
    return null;
  }

  const cookie = cookieHeader.split(';').find((part) => part.trim().startsWith('refresh_token='));
  if (!cookie) {
    return null;
  }

  return cookie.trim().slice('refresh_token='.length);
}

function sendAuthenticationResponse(res, result) {
  res.cookie('refresh_token', result.refreshToken, result.cookieOptions);
  res.status(200).json({
    data: {
      accessToken: result.accessToken,
      user: result.user
    }
  });
}

function createLoginHandler(authenticationService) {
  return async function login(req, res, next) {
    try {
      const result = await authenticationService(req.validated.body);

      sendAuthenticationResponse(res, result);
    } catch (error) {
      next(error);
    }
  };
}

const login = createLoginHandler(authenticate);

function createRefreshHandler(authenticationService) {
  return async function refresh(req, res, next) {
    try {
      const result = await authenticationService(getRefreshTokenFromCookie(req.headers?.cookie));
      sendAuthenticationResponse(res, result);
    } catch (error) {
      if (error instanceof RefreshAuthenticationError) {
        res.clearCookie('refresh_token', {
          httpOnly: error.cookieOptions.httpOnly,
          secure: error.cookieOptions.secure,
          sameSite: error.cookieOptions.sameSite,
          path: error.cookieOptions.path
        });
      }
      next(error);
    }
  };
}

const refresh = createRefreshHandler(refreshAuthentication);

function clearRefreshCookie(res, cookieOptions) {
  res.clearCookie('refresh_token', {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
    path: cookieOptions.path
  });
}

function createLogoutHandler(authenticationService) {
  return async function logout(req, res, next) {
    try {
      const result = await authenticationService(getRefreshTokenFromCookie(req.headers?.cookie));
      clearRefreshCookie(res, result.cookieOptions);
      res.status(200).json({ message: 'Logged out.' });
    } catch (error) {
      next(error);
    }
  };
}

function createLogoutAllHandler(authenticationService) {
  return async function logoutAll(req, res, next) {
    try {
      const result = await authenticationService(req.user.userId);
      clearRefreshCookie(res, result.cookieOptions);
      res.status(200).json({ message: 'Logged out from all sessions.' });
    } catch (error) {
      next(error);
    }
  };
}

const logout = createLogoutHandler(revokeSession);
const logoutAll = createLogoutAllHandler(revokeAllSessions);

function createCurrentUserHandler() {
  return function currentUser(req, res) {
    res.status(200).json({
      data: {
        user: req.user
      }
    });
  };
}

const currentUser = createCurrentUserHandler();

module.exports = {
  createCurrentUserHandler,
  createLoginHandler,
  createLogoutAllHandler,
  createLogoutHandler,
  createRefreshHandler,
  clearRefreshCookie,
  currentUser,
  getRefreshTokenFromCookie,
  login,
  logout,
  logoutAll,
  refresh,
  sendAuthenticationResponse
};
