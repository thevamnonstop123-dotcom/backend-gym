"use strict";

const { Op, UniqueConstraintError } = require("sequelize");
const db = require("../models");

async function createEvent(event, transaction) {
  if (!transaction)
    throw new Error("A transaction is required to create a notification.");
  const users = await db.User.findAll({
    attributes: ["userId"],
    where: { status: "Active" },
    include: [
      {
        model: db.Role,
        as: "role",
        attributes: ["name"],
        where: { name: { [Op.in]: event.roles } },
        required: true,
      },
      { model: db.Staff, as: "staff", attributes: ["status"], required: false },
    ],
    transaction,
  });
  const eligible = users.filter(
    (user) =>
      (!user.staff || user.staff.status === "Active") &&
      (event.category !== "booking" ||
        user.role?.name !== "Trainer" ||
        String(user.userId) === String(event.trainerUserId)),
  );
  let notification;
  try {
    notification = await db.Notification.create(
      {
        category: event.category,
        sourceModule: event.sourceModule || event.category,
        targetRole: event.targetRole || null,
        eventKey: event.eventKey || null,
        type: event.type,
        title: event.title,
        message: event.message,
        memberId: event.memberId || null,
        subscriptionId: event.subscriptionId || null,
        relatedClassId: event.relatedClassId || null,
        createdByUserId: event.createdByUserId || null,
      },
      { transaction },
    );
  } catch (error) {
    if (
      event.eventKey &&
      error instanceof UniqueConstraintError &&
      (["event_key", "notifications_event_key_unique"].some((name) =>
        Object.hasOwn(error.fields || {}, name) || error.errors?.some((item) => item.path === name)))
    )
      return null;
    throw error;
  }
  if (eligible.length)
    await db.NotificationRecipient.bulkCreate(
      eligible.map((user) => ({
        notificationId: notification.notificationId,
        recipientUserId: user.userId,
        status: "unread",
      })),
      { transaction },
    );
  return notification;
}

module.exports = { createEvent };

const { QueryTypes } = require("sequelize");
const { markSafeApplicationError } = require("../utils/safe-error-log");
const categoriesByRole = Object.freeze({
  Admin: [
    "announcement",
    "subscription",
    "payment",
    "booking",
    "stripe",
    "report",
    "class_timetable",
  ],
  Receptionist: ["announcement", "subscription", "payment", "booking"],
  Accountant: ["announcement", "payment"],
  Trainer: ["announcement", "booking"],
});
function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = "VALIDATION_ERROR";
  return markSafeApplicationError(error);
}
function notFound() {
  const error = new Error("Notification not found.");
  error.status = 404;
  error.code = "NOTIFICATION_NOT_FOUND";
  return markSafeApplicationError(error);
}
function idValue(id) {
  if (!/^[1-9]\d{0,19}$/.test(String(id)) || BigInt(id) > 18446744073709551615n)
    throw badRequest("Invalid notification identifier.");
  return String(id);
}
function pageValue(value, fallback, max) {
  if (value === undefined) return fallback;
  if (
    !/^\d+$/.test(String(value)) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < 1 ||
    Number(value) > max
  )
    throw badRequest("Invalid pagination.");
  return Number(value);
}
function access(user) {
  const role = user?.role?.name;
  if (!categoriesByRole[role] || !Number.isSafeInteger(user?.userId))
    throw badRequest("Invalid notification context.");
  return { userId: user.userId, role, categories: categoriesByRole[role] };
}
const feedScope = `r.recipient_user_id = :userId AND n.archived_at IS NULL
  AND n.category IN (:categories) AND n.type <> 'activation_marker'
  AND (n.category <> 'announcement' OR n.target_role IS NULL OR FIND_IN_SET(:role, n.target_role) > 0)
  AND (:role <> 'Trainer' OR n.category <> 'booking' OR EXISTS (
    SELECT 1 FROM gym_classes c JOIN trainers t ON t.trainer_id=c.trainer_id
    JOIN staff s ON s.staff_id=t.staff_id WHERE c.class_id=n.related_class_id AND s.user_id=:userId
  ))`;
async function list(user, filters = {}) {
  const p = access(user);
  const page = pageValue(filters.page, 1, 1000000),
    limit = pageValue(filters.limit, 20, 100);
  if (
    filters.status !== undefined &&
    !["read", "unread", "all"].includes(filters.status)
  )
    throw badRequest("Invalid notification status.");
  const status =
    filters.status && filters.status !== "all" ? " AND r.status = :status" : "";
  const params = {
    ...p,
    status: filters.status || "all",
    limit,
    offset: (page - 1) * limit,
  };
  const rows = await db.sequelize.query(
    `SELECT n.notification_id AS id,n.category,n.type,n.title,n.message,n.created_at AS createdAt,n.related_class_id AS relatedClassId,r.status,r.read_at AS readAt FROM notification_recipients r JOIN notifications n ON n.notification_id=r.notification_id WHERE ${feedScope}${status} ORDER BY n.created_at DESC,n.notification_id DESC LIMIT :limit OFFSET :offset`,
    { replacements: params, type: QueryTypes.SELECT },
  );
  const [count] = await db.sequelize.query(
    `SELECT COUNT(*) AS total FROM notification_recipients r JOIN notifications n ON n.notification_id=r.notification_id WHERE ${feedScope}${status}`,
    { replacements: params, type: QueryTypes.SELECT },
  );
  return {
    data: rows.map((row) => ({
      ...row,
      id: String(row.id),
      relatedClassId:
        row.relatedClassId == null ? null : String(row.relatedClassId),
    })),
    pagination: { page, limit, total: Number(count.total) },
  };
}
async function unreadCount(user) {
  const [row] = await db.sequelize.query(
    `SELECT COUNT(*) AS total FROM notification_recipients r JOIN notifications n ON n.notification_id=r.notification_id WHERE ${feedScope} AND r.status='unread'`,
    { replacements: access(user), type: QueryTypes.SELECT },
  );
  return { count: Number(row.total) };
}
async function markRead(user, id) {
  const params = { ...access(user), id: idValue(id) };
  const rows = await db.sequelize.query(
    `SELECT r.notification_recipient_id AS id FROM notification_recipients r JOIN notifications n ON n.notification_id=r.notification_id WHERE ${feedScope} AND n.notification_id=:id LIMIT 1`,
    { replacements: params, type: QueryTypes.SELECT },
  );
  if (!rows.length) throw notFound();
  await db.sequelize.query(
    `UPDATE notification_recipients r JOIN notifications n ON n.notification_id=r.notification_id SET r.read_at=COALESCE(r.read_at,CURRENT_TIMESTAMP(3)),r.status='read' WHERE ${feedScope} AND n.notification_id=:id`,
    { replacements: params },
  );
}
async function markAllRead(user) {
  await db.sequelize.query(
    `UPDATE notification_recipients r JOIN notifications n ON n.notification_id=r.notification_id SET r.read_at=COALESCE(r.read_at,CURRENT_TIMESTAMP(3)),r.status='read' WHERE ${feedScope} AND r.status='unread'`,
    { replacements: access(user) },
  );
}
async function announcements(filters = {}) {
  const page = pageValue(filters.page, 1, 1000000),
    limit = pageValue(filters.limit, 20, 100);
  const rows = await db.sequelize.query(
    "SELECT notification_id AS id,title,message,created_at AS createdAt,archived_at AS archivedAt FROM notifications WHERE category='announcement' ORDER BY created_at DESC,notification_id DESC LIMIT :limit OFFSET :offset",
    {
      replacements: { limit, offset: (page - 1) * limit },
      type: QueryTypes.SELECT,
    },
  );
  const [count] = await db.sequelize.query(
    "SELECT COUNT(*) AS total FROM notifications WHERE category='announcement'",
    { type: QueryTypes.SELECT },
  );
  return {
    data: rows.map((row) => ({ ...row, id: String(row.id) })),
    pagination: { page, limit, total: Number(count.total) },
  };
}
async function createAnnouncement(user, input = {}) {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  const roles = input.targetRoles;
  if (
    !title ||
    title.length > 150 ||
    !message ||
    message.length > 5000 ||
    !Array.isArray(roles) ||
    roles.length < 1 ||
    roles.length > 4 ||
    new Set(roles).size !== roles.length ||
    roles.some((role) => !Object.hasOwn(categoriesByRole, role))
  )
    throw badRequest("Invalid announcement.");
  return db.sequelize.transaction((transaction) =>
    createEvent(
      {
        category: "announcement",
        type: "announcement",
        sourceModule: "announcements",
        title,
        message,
        roles,
        targetRole: roles.join(","),
        createdByUserId: user.userId,
      },
      transaction,
    ),
  );
}
async function archive(id) {
  const notification = await db.Notification.findOne({
    where: { notificationId: idValue(id), category: "announcement" },
  });
  if (!notification) throw notFound();
  if (!notification.archivedAt)
    await notification.update({ archivedAt: new Date() });
}
Object.assign(module.exports, {
  list,
  unreadCount,
  markRead,
  markAllRead,
  announcements,
  createAnnouncement,
  archive,
});

async function bookingEvent({ bookingId, classId, action, memberId, gymClass }, transaction) {
  if (!bookingId || !classId || !['created','cancelled'].includes(action)) throw new Error('Invalid booking notification event.');
  const cls = gymClass || await db.GymClass.findByPk(classId, { attributes:['trainerId'], transaction });
  if (!cls) throw new Error('Booking class not found.');
  const trainer = await db.Trainer.findByPk(cls.trainerId, {
    attributes:['trainerId'], include:[{model:db.Staff,as:'staff',attributes:['userId'],required:false}], transaction
  });
  return createEvent({
    category:'booking', type:`booking_${action}`, eventKey:`booking:${bookingId}:${action}`,
    roles:['Admin','Receptionist','Trainer'], trainerUserId:trainer?.staff?.userId,
    title: action === 'created' ? 'Class booking created' : 'Class booking cancelled',
    message: action === 'created' ? 'A class booking was created.' : 'A class booking was cancelled.',
    relatedClassId:classId, memberId
  },transaction);
}
module.exports.bookingEvent=bookingEvent;
