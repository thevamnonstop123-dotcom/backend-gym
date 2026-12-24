"use strict";
const service = require("../services/notification.service");
const wrap = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (error) {
    next(error);
  }
};
exports.list = wrap(async (req, res) =>
  res.json(await service.list(req.user, req.query)),
);
exports.unreadCount = wrap(async (req, res) =>
  res.json({ data: await service.unreadCount(req.user) }),
);
exports.markRead = wrap(async (req, res) => {
  await service.markRead(req.user, req.params.id);
  res.status(204).end();
});
exports.markAllRead = wrap(async (req, res) => {
  await service.markAllRead(req.user);
  res.status(204).end();
});
exports.announcements = wrap(async (req, res) =>
  res.json(await service.announcements(req.query)),
);
exports.createAnnouncement = wrap(async (req, res) => {
  const row = await service.createAnnouncement(req.user, req.body);
  res.status(201).json({ data: { id: String(row.notificationId) } });
});
exports.archive = wrap(async (req, res) => {
  await service.archive(req.params.id);
  res.status(204).end();
});
