'use strict';
const express = require('express');
const authenticate = require('../middleware/auth/authenticate');
const controller = require('../controllers/reportAnnouncement.controller');
const router = express.Router();
router.use(authenticate);
router.get('/reports', controller.reports);
router.post('/reports', controller.submit);
router.patch('/reports/:reportId/review', controller.review);
router.post('/reports/:reportId/replies', controller.reply);
router.get('/announcements', controller.announcements);
router.get('/announcements/:announcementId/versions', controller.announcementVersions);
router.post('/announcements', controller.publish);
router.post('/announcements/:announcementId/acknowledgements', controller.acknowledge);
module.exports = router;

