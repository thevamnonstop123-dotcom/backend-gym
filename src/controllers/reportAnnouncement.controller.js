'use strict';
const service = require('../services/reportAnnouncement.service');
const reports = async (req, res, next) => { try { res.json({ data: { reports: await service.listReports(req.user) } }); } catch (e) { next(e); } };
const submit = async (req, res, next) => { try { res.status(201).json({ data: { report: await service.submitReport(req.user, req.body) } }); } catch (e) { next(e); } };
const review = async (req, res, next) => { try { res.json({ data: { report: await service.reviewReport(req.user, req.params.reportId, req.body.status) } }); } catch (e) { next(e); } };
const reply = async (req, res, next) => { try { res.status(201).json({ data: { reply: await service.replyReport(req.user, req.params.reportId, req.body.message) } }); } catch (e) { next(e); } };
const announcements = async (req, res, next) => { try { res.json({ data: { announcements: await service.listAnnouncements(req.user) } }); } catch (e) { next(e); } };
const announcementVersions = async (req, res, next) => {
  try {
    res.json({
      data: {
        versions: await service.listAnnouncementVersions(
          req.user,
          req.params.announcementId
        ),
      },
    });
  } catch (e) {
    next(e);
  }
};
const publish = async (req, res, next) => { try { res.status(201).json({ data: { announcement: await service.publishAnnouncement(req.user, req.body) } }); } catch (e) { next(e); } };
const acknowledge = async (req, res, next) => { try { res.json({ data: { acknowledgement: await service.acknowledge(req.user, req.params.announcementId, req.body.note) } }); } catch (e) { next(e); } };
module.exports = { reports, submit, review, reply, announcements, announcementVersions, publish, acknowledge };

