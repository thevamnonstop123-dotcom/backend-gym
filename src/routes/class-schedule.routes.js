
'use strict';

const express = require('express');

const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');

const controller = require('../controllers/class-schedule.controller');
const PERMISSIONS = require('../constants/rbac/permissions');

const router = express.Router();

// Log every incoming class schedule request
router.use((req, res, next) => {
  console.log(
    'CLASS SCHEDULE REQUEST:',
    req.method,
    req.originalUrl
  );
  next();
});

// Authentication
router.use(authenticate);

// Class Schedule permissions
const canViewSchedule = authorize(
  ...PERMISSIONS.CLASS_SCHEDULE_READ.filter((role) => role !== 'Trainer')
);

const canCreateSchedule = authorize(
  ...PERMISSIONS.CLASS_SCHEDULE_CREATE
);

const canUpdateSchedule = authorize(
  ...PERMISSIONS.CLASS_SCHEDULE_UPDATE
);

const canDeleteSchedule = authorize(
  ...PERMISSIONS.CLASS_SCHEDULE_DELETE
);

// View all schedules
router.get(
  '/',
  canViewSchedule,
  controller.list
);

// View active trainers
router.get(
  '/trainers',
  canViewSchedule,
  controller.trainers
);

// View schedule detail
router.get(
  '/:id',
  canViewSchedule,
  controller.detail
);

// Create schedule
router.post(
  '/',
  canCreateSchedule,
  controller.create
);

// Update schedule
router.put(
  '/:id',
  canUpdateSchedule,
  controller.update
);

// Delete schedule
router.delete(
  '/:id',
  canDeleteSchedule,
  controller.remove
);

module.exports = router;
