'use strict';
const { Op } = require('sequelize');
const db = require('../models');

function httpError(status, message, code) { const error = new Error(message); error.status = status; error.statusCode = status; error.code = code; return error; }
const roleName = (user) => typeof user.role === 'string' ? user.role : user.role?.name;
const admin = (user) => roleName(user) === 'Admin';
const reportStatus = (value) => ({ Pending: 'pending', 'Needs Info': 'needs_info', Approved: 'approved', Rejected: 'rejected' }[value] || value);
const announcementView = (row) => {
  const item = typeof row.toJSON === 'function' ? row.toJSON() : row;
  return {
    ...item,
    id: item.announcementId,
    version: item.versionNo,
    message: item.body,
    effective_from: item.effectiveFrom,
    created_at: item.createdAt,
  };
};

async function listReports(user) {
  const where = admin(user) ? {} : { submittedByUserId: user.userId };
  const rows = await db.StaffReport.findAll({ where, include: [{ model: db.StaffReportReply, as: 'replies', include: [{ model: db.User, as: 'sender', attributes: ['userId', 'email'] }] }], order: [['createdAt', 'DESC']] });
  return rows.map((row) => { const item = row.toJSON(); item.status = ({ pending: 'Pending', needs_info: 'Needs Info', approved: 'Approved', rejected: 'Rejected', submitted: 'Pending', reviewed: 'Approved', confirmed: 'Approved' })[item.status] || item.status; return item; });
}
async function submitReport(user, values) {
  const row = await db.StaffReport.create({ submittedByUserId: user.userId, submittedRole: roleName(user), reportType: values.report_type || values.reportType || 'General', relatedClassId: values.related_class_id || values.relatedClassId || null, title: values.title, content: values.content || values.details, attachments: values.attachments || null, status: 'pending' });
  await row.update({ code: `REP-${String(row.reportId).padStart(6, '0')}` }); return row;
}
async function reviewReport(user, reportId, value) {
  if (!admin(user)) throw httpError(403, 'Only an administrator can review reports.', 'FORBIDDEN');
  const row = await db.StaffReport.findByPk(reportId); if (!row) throw httpError(404, 'Report not found.', 'REPORT_NOT_FOUND');
  const status = reportStatus(value); if (!['approved', 'rejected', 'needs_info'].includes(status)) throw httpError(400, 'Invalid report status.', 'VALIDATION_ERROR');
  await db.sequelize.transaction(async (transaction) => { await row.update({ status, reviewedByUserId: user.userId, reviewedAt: new Date() }, { transaction }); await db.StaffReportReply.create({ reportId: row.reportId, senderId: user.userId, senderRole: roleName(user), message: `Status changed to ${status}.`, statusChangedTo: status }, { transaction }); }); return row;
}
async function replyReport(user, reportId, message) {
  const row = await db.StaffReport.findByPk(reportId); if (!row) throw httpError(404, 'Report not found.', 'REPORT_NOT_FOUND');
  if (!admin(user) && row.submittedByUserId !== user.userId) throw httpError(403, 'You cannot access this report.', 'FORBIDDEN');
  if (typeof message !== 'string' || !message.trim()) throw httpError(400, 'Reply message is required.', 'VALIDATION_ERROR');
  return db.StaffReportReply.create({ reportId, senderId: user.userId, senderRole: roleName(user), message: message.trim() });
}
async function listAnnouncements(user) {
  const rows = await db.Announcement.findAll({ where: { isCurrent: true, status: 'active' }, include: [{ model: db.AnnouncementAcknowledgement, as: 'acknowledgements' }], order: [['publishedAt', 'DESC']] });
  const visibleRows = rows.filter((row) => admin(user) || row.audiences.includes('All Staff') || row.audiences.includes(roleName(user)));
  const rootIds = [...new Set(visibleRows.map((row) => row.parentId || row.announcementId))];
  const versionRows = rootIds.length ? await db.Announcement.findAll({
    where: { [Op.or]: [{ announcementId: { [Op.in]: rootIds } }, { parentId: { [Op.in]: rootIds } }] },
    order: [['versionNo', 'ASC']],
  }) : [];
  const versionsByRoot = new Map();
  for (const version of versionRows) {
    const rootId = version.parentId || version.announcementId;
    const versions = versionsByRoot.get(String(rootId)) || [];
    versions.push(announcementView(version));
    versionsByRoot.set(String(rootId), versions);
  }
  return visibleRows
    .map((row) => {
      const item = announcementView(row);
      item.acks = Object.fromEntries((item.acknowledgements || []).map((ack) => [
        String(ack.userId),
        { at: ack.acknowledgedAt || ack.seenAt, note: ack.ackNote || null },
      ]));
      item.versions = versionsByRoot.get(String(row.parentId || row.announcementId)) || [];
      return item;
    });
}
async function listAnnouncementVersions(user, announcementId) {
  if (!admin(user)) {
    throw httpError(403, 'Only an administrator can view announcement history.', 'FORBIDDEN');
  }

  const announcement = /^\d+$/.test(String(announcementId))
    ? await db.Announcement.findByPk(announcementId)
    : await db.Announcement.findOne({ where: { code: String(announcementId) }, order: [['versionNo', 'DESC']] });
  if (!announcement) {
    throw httpError(404, 'Announcement not found.', 'ANNOUNCEMENT_NOT_FOUND');
  }

  const rootId = announcement.parentId || announcement.announcementId;
  const rows = await db.Announcement.findAll({
    where: {
      [Op.or]: [
        { announcementId: rootId },
        { parentId: rootId },
      ],
    },
    order: [['versionNo', 'ASC']],
  });

  return rows.map(announcementView);
}
async function publishAnnouncement(user, values) {
  if (!admin(user)) throw httpError(403, 'Only an administrator can publish announcements.', 'FORBIDDEN');
  const requestedAudiences = values.audiences;
  if (requestedAudiences !== undefined && (!Array.isArray(requestedAudiences) || !requestedAudiences.length)) throw httpError(400, 'At least one audience is required.', 'VALIDATION_ERROR');
  return db.sequelize.transaction(async (transaction) => {
    const selector = values.parentId || values.id || values.announcementId || values.code;
    let previous = null;
    if (selector !== undefined && selector !== null && selector !== '') {
      previous = /^\d+$/.test(String(selector))
        ? await db.Announcement.findByPk(selector, { transaction, lock: transaction.LOCK.UPDATE })
        : await db.Announcement.findOne({ where: { code: String(selector) }, order: [['versionNo', 'DESC']], transaction, lock: transaction.LOCK.UPDATE });
      if (!previous) throw httpError(404, 'Announcement not found.', 'ANNOUNCEMENT_NOT_FOUND');
    }

    let root = null;
    let versionNo = 1;
    let code = `ANN-${Date.now().toString(36).toUpperCase()}`;
    if (previous) {
      const rootId = previous.parentId || previous.announcementId;
      root = await db.Announcement.findByPk(rootId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!root) throw httpError(404, 'Announcement version root not found.', 'ANNOUNCEMENT_NOT_FOUND');
      const versions = await db.Announcement.findAll({
        where: { [Op.or]: [{ announcementId: rootId }, { parentId: rootId }] },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      versionNo = Math.max(...versions.map((version) => version.versionNo)) + 1;
      code = root.code;
      await db.Announcement.update({ isCurrent: false }, {
        where: { [Op.or]: [{ announcementId: rootId }, { parentId: rootId }] },
        transaction,
      });
    }

    const fallback = previous || {};
    return db.Announcement.create({
      code,
      parentId: root?.announcementId || null,
      versionNo,
      isCurrent: true,
      title: values.title ?? fallback.title,
      category: values.category ?? fallback.category ?? 'Notice',
      audiences: requestedAudiences ?? fallback.audiences,
      body: values.body ?? values.message ?? fallback.body,
      effectiveFrom: values.effectiveFrom || values.effective_from || fallback.effectiveFrom || new Date().toISOString().slice(0, 10),
      publishedAt: new Date(),
      restoredFromVersion: values.restoredFromVersion ?? values.restored_from_version ?? null,
      createdBy: user.userId,
    }, { transaction });
  });
}
async function acknowledge(user, id, note) {
  const idIsNumeric = /^\d+$/.test(String(id));
  const row = await db.Announcement.findOne({ where: { ...(idIsNumeric ? { announcementId: id } : { code: String(id) }), isCurrent: true, status: 'active' } }); if (!row) throw httpError(404, 'Announcement not found.', 'ANNOUNCEMENT_NOT_FOUND');
  const role = roleName(user); if (!admin(user) && !row.audiences.includes('All Staff') && !row.audiences.includes(role)) throw httpError(403, 'This announcement is not addressed to your role.', 'FORBIDDEN');
  const now = new Date(); const [ack] = await db.AnnouncementAcknowledgement.findOrCreate({ where: { announcementId: row.announcementId, userId: user.userId }, defaults: { roleSnapshot: role, seenAt: now, acknowledgedAt: now, ackNote: note || null } });
  if (!ack.acknowledgedAt) await ack.update({ seenAt: ack.seenAt || now, acknowledgedAt: now, ackNote: note || null }); return ack;
}
module.exports = { listReports, submitReport, reviewReport, replyReport, listAnnouncements, listAnnouncementVersions, publishAnnouncement, acknowledge };
