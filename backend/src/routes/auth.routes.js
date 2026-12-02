'use strict';

const express = require('express');
const {
  currentUser,
  login,
  logout,
  logoutAll,
  refresh
} = require('../controllers/auth.controller');
const authenticate = require('../middleware/authenticate');
const { validateLogin } = require('../validators/auth.validator');

const router = express.Router();

router.post('/login', validateLogin, login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.use(authenticate);
router.post('/logout-all', logoutAll);
router.get('/me', currentUser);

module.exports = router;
