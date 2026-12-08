'use strict';

const express = require('express');
const {
  currentUser,
  login,
  logout,
  logoutAll,
  refresh
} = require('../controllers/auth.controller');
const authenticate = require('../middleware/auth/authenticate');
const {
  createLoginRateLimiter,
  createRefreshRateLimiter
} = require('../middleware/auth/auth-rate-limit');
const { validateLogin } = require('../validators/auth.validator');
const { createAuthCsrfProtection } = require('../middleware/auth/auth-csrf');

function createAuthRouter({
  loginLimiter = createLoginRateLimiter(),
  refreshLimiter = createRefreshRateLimiter(),
  loginHandler = login,
  refreshHandler = refresh,
  logoutHandler = logout,
  logoutAllHandler = logoutAll,
  currentUserHandler = currentUser,
  authenticateMiddleware = authenticate,
  csrfProtection = createAuthCsrfProtection()
} = {}) {
  const router = express.Router();

  router.post('/login', loginLimiter, csrfProtection, validateLogin, loginHandler);
  router.post('/refresh', refreshLimiter, csrfProtection, refreshHandler);
  router.post('/logout', csrfProtection, logoutHandler);
  router.use(authenticateMiddleware);
  router.post('/logout-all', logoutAllHandler);
  router.get('/me', currentUserHandler);

  return router;
}

const router = createAuthRouter();

module.exports = router;
module.exports.createAuthRouter = createAuthRouter;
