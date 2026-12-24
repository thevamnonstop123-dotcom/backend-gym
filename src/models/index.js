"use strict";
const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const entries = [
  ["Role", "role"],
  ["User", "user"],
  ["Staff", "staff"],
  ["AuthSession", "auth-session"],
  ["Member", "member"],
  ["Guest", "guest"],
  ["MembershipPlan", "membershipPlan"],
  ["MembershipSettings", "membership-settings"],
  ["DailyPass", "dailyPass"],
  ["Promotion", "promotion"],
  ["Equipment", "equipment"],
  ["ExpenseCategory", "expense-category"],
  ["Trainer", "trainer"],
  ["Subscription", "subscription"],
  ["GymClass", "gym-class"],
  ["GymMemberAttendance", "gym-member-attendance"],
  ["StaffWorkAttendance", "staff-work-attendance"],
  ["Expense", "expense"],
  ["Payment", "payment"],
  ["PaymentVerificationLog", "paymentVerificationLog"],
  ["ClassBooking", "class-booking"],
  ["StaffReport", "staffReport"],
  ["ClassAttendance", "class-attendance"],
  ["Notification", "notification"],
  ["NotificationRecipient", "notification-recipient"],
  ["Announcement", "announcement"],
  ["AnnouncementAcknowledgement", "anouncementAcknowledgement"],
  ["StaffReportReply", "StaffReportReply"],
];
const models = Object.fromEntries(
  entries.map(([name, file]) => [
    name,
    require(`./${file}.model`)(sequelize, DataTypes),
  ]),
);
const {
  Role,
  User,
  Staff,
  AuthSession,
  Member,
  Guest,
  MembershipPlan,
  MembershipSettings,
  DailyPass,
  Promotion,
  ExpenseCategory,
  Trainer,
  Subscription,
  GymClass,
  GymMemberAttendance,
  StaffWorkAttendance,
  Expense,
  Payment,
  PaymentVerificationLog,
  ClassBooking,
  StaffReport,
  ClassAttendance,
  Notification,
  NotificationRecipient,
  Announcement,
  AnnouncementAcknowledgement,
  StaffReportReply,
} = models;
const restrict = { onDelete: "RESTRICT", onUpdate: "RESTRICT" };
const resolveAttribute = (model, name) => {
  const normalize = (value) => value.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  const normalizedName = normalize(name);
  const attribute = Object.entries(model.rawAttributes).find(
    ([key, definition]) =>
      normalize(key) === normalizedName || normalize(definition.field || key) === normalizedName,
  );

  if (!attribute) {
    throw new Error(`Association attribute "${name}" does not exist on ${model.name}.`);
  }

  return attribute[0];
};
const bt = (a, b, f, as, t, options = restrict) =>
  a.belongsTo(b, {
    foreignKey: resolveAttribute(a, f),
    targetKey: resolveAttribute(b, t),
    as,
    ...options,
  });
const hm = (a, b, f, as, k, options = restrict) =>
  a.hasMany(b, {
    foreignKey: resolveAttribute(b, f),
    sourceKey: resolveAttribute(a, k),
    as,
    ...options,
  });
const ho = (a, b, f, as, k, options = restrict) =>
  a.hasOne(b, {
    foreignKey: resolveAttribute(b, f),
    sourceKey: resolveAttribute(a, k),
    as,
    ...options,
  });
hm(Role, User, "roleId", "users", "roleId");
bt(User, Role, "roleId", "role", "roleId");
ho(User, Staff, "userId", "staff", "userId");
bt(Staff, User, "userId", "user", "userId");
hm(User, AuthSession, "userId", "authSessions", "userId");
bt(AuthSession, User, "userId", "user", "userId");
bt(
  AuthSession,
  AuthSession,
  "replacedBySessionId",
  "replacedBySession",
  "sessionId",
  { onDelete: "SET NULL", onUpdate: "RESTRICT" },
);
ho(Staff, Trainer, "staffId", "trainer", "staffId");
bt(Trainer, Staff, "staffId", "staff", "staffId");
bt(Subscription, Member, "memberId", "member", "memberId");
hm(Member, Subscription, "memberId", "subscriptions", "memberId");
bt(Subscription, MembershipPlan, "planId", "membershipPlan", "plan_id");
hm(MembershipPlan, Subscription, "planId", "subscriptions", "plan_id");
bt(Subscription, Promotion, "promotionId", "promotion", "promotion_id");
hm(Promotion, Subscription, "promotionId", "subscriptions", "promotion_id");
bt(GymClass, Trainer, "trainerId", "trainer", "trainerId");
hm(Trainer, GymClass, "trainerId", "gymClasses", "trainerId");
bt(GymClass, User, "createdBy", "createdByUser", "userId");
hm(User, GymClass, "createdBy", "createdGymClasses", "userId");
bt(GymMemberAttendance, Member, "memberId", "member", "memberId");
hm(Member, GymMemberAttendance, "memberId", "gymMemberAttendances", "memberId");
bt(GymMemberAttendance, User, "checkedInBy", "checkedInByUser", "userId");
hm(
  User,
  GymMemberAttendance,
  "checkedInBy",
  "gymAttendancesCheckedIn",
  "userId",
);
bt(GymMemberAttendance, User, "checkedOutBy", "checkedOutByUser", "userId");
hm(
  User,
  GymMemberAttendance,
  "checkedOutBy",
  "gymAttendancesCheckedOut",
  "userId",
);
bt(StaffWorkAttendance, Staff, "staffId", "staff", "staffId");
hm(Staff, StaffWorkAttendance, "staffId", "workAttendances", "staffId");
bt(StaffWorkAttendance, User, "recordedBy", "recordedByUser", "userId");
hm(
  User,
  StaffWorkAttendance,
  "recordedBy",
  "recordedStaffWorkAttendances",
  "userId",
);
bt(Expense, ExpenseCategory, "categoryId", "expenseCategory", "categoryId");
hm(ExpenseCategory, Expense, "categoryId", "expenses", "categoryId");
bt(Expense, User, "recordedBy", "recordedByUser", "userId");
hm(User, Expense, "recordedBy", "recordedExpenses", "userId");
for (const [target, f, as, inverse, key] of [
  [Member, "memberId", "member", "payments", "memberId"],
  [Guest, "guestId", "guest", "payments", "guestId"],
  [
    Subscription,
    "subscriptionId",
    "subscription",
    "payments",
    "subscriptionId",
  ],
  [DailyPass, "dailyPassId", "dailyPass", "payments", "daily_pass_id"],
]) {
  bt(Payment, target, f, as, key);
  hm(target, Payment, f, inverse, key);
}
bt(PaymentVerificationLog, Payment, 'payment_id', 'payment', 'payment_id');
hm(Payment, PaymentVerificationLog, 'payment_id', 'verificationLogs', 'payment_id');
bt(
  Payment,
  Payment,
  "settled_from_payment_id",
  "settledFromPayment",
  "payment_id",
  { onDelete: "SET NULL", onUpdate: "RESTRICT" },
);
hm(
  Payment,
  Payment,
  "settled_from_payment_id",
  "settlementPayments",
  "payment_id",
  { onDelete: "SET NULL", onUpdate: "RESTRICT" },
);
bt(ClassBooking, GymClass, "classId", "gymClass", "classId");
hm(GymClass, ClassBooking, "classId", "classBookings", "classId");
bt(ClassBooking, Member, "memberId", "member", "memberId");
hm(Member, ClassBooking, "memberId", "classBookings", "memberId");
bt(ClassBooking, User, "bookedBy", "bookedByUser", "userId");
hm(User, ClassBooking, "bookedBy", "classBookingsCreated", "userId");
bt(ClassBooking, User, "cancelledBy", "cancelledByUser", "userId");
hm(User, ClassBooking, "cancelledBy", "classBookingsCancelled", "userId");
bt(StaffReport, User, "submittedByUserId", "submittedByUser", "userId");
hm(User, StaffReport, "submittedByUserId", "submittedReports", "userId");
bt(StaffReport, User, "reviewedByUserId", "reviewedByUser", "userId");
hm(User, StaffReport, "reviewedByUserId", "reviewedReports", "userId");
bt(StaffReportReply, StaffReport, "reportId", "report", "reportId", { onDelete: "CASCADE", onUpdate: "CASCADE" });
hm(StaffReport, StaffReportReply, "reportId", "replies", "reportId", { onDelete: "CASCADE", onUpdate: "CASCADE" });
bt(StaffReportReply, User, "senderId", "sender", "userId");
hm(User, StaffReportReply, "senderId", "reportReplies", "userId");
bt(Announcement, Announcement, "parentId", "parent", "announcementId", { onDelete: "RESTRICT", onUpdate: "CASCADE" });
hm(Announcement, Announcement, "parentId", "versions", "announcementId", { onDelete: "RESTRICT", onUpdate: "CASCADE" });
bt(Announcement, User, "createdBy", "createdByUser", "userId");
hm(User, Announcement, "createdBy", "announcements", "userId");
bt(AnnouncementAcknowledgement, Announcement, "announcementId", "announcement", "announcementId", { onDelete: "CASCADE", onUpdate: "CASCADE" });
hm(Announcement, AnnouncementAcknowledgement, "announcementId", "acknowledgements", "announcementId", { onDelete: "CASCADE", onUpdate: "CASCADE" });
bt(AnnouncementAcknowledgement, User, "userId", "user", "userId", { onDelete: "CASCADE", onUpdate: "CASCADE" });
hm(User, AnnouncementAcknowledgement, "userId", "announcementAcknowledgements", "userId", { onDelete: "CASCADE", onUpdate: "CASCADE" });
bt(StaffReport, GymClass, "relatedClassId", "relatedGymClass", "classId");
hm(GymClass, StaffReport, "relatedClassId", "staffReports", "classId");
bt(ClassAttendance, GymClass, "classId", "gymClass", "classId");
hm(GymClass, ClassAttendance, "classId", "classAttendances", "classId");
bt(ClassAttendance, Member, "memberId", "member", "memberId");
hm(Member, ClassAttendance, "memberId", "classAttendances", "memberId");
bt(ClassAttendance, Guest, "guestId", "guest", "guestId");
hm(Guest, ClassAttendance, "guestId", "classAttendances", "guestId");
bt(ClassAttendance, ClassBooking, "bookingId", "classBooking", "bookingId");
ho(ClassBooking, ClassAttendance, "bookingId", "classAttendance", "bookingId");
bt(ClassAttendance, User, "recordedBy", "recordedByUser", "userId");
hm(User, ClassAttendance, "recordedBy", "recordedClassAttendances", "userId");
bt(Notification, User, "createdByUserId", "createdByUser", "userId");
hm(User, Notification, "createdByUserId", "createdNotifications", "userId");
bt(Notification, Member, "memberId", "member", "memberId");
hm(Member, Notification, "memberId", "notifications", "memberId");
bt(
  Notification,
  Subscription,
  "subscriptionId",
  "subscription",
  "subscriptionId",
);
hm(
  Subscription,
  Notification,
  "subscriptionId",
  "notifications",
  "subscriptionId",
);
bt(Notification, StaffReport, "reportId", "staffReport", "reportId");
hm(StaffReport, Notification, "reportId", "notifications", "reportId");
bt(Notification, GymClass, "relatedClassId", "relatedGymClass", "classId");
hm(GymClass, Notification, "relatedClassId", "notifications", "classId");
bt(
  NotificationRecipient,
  Notification,
  "notificationId",
  "notification",
  "notificationId",
);
hm(
  Notification,
  NotificationRecipient,
  "notificationId",
  "recipients",
  "notificationId",
);
bt(NotificationRecipient, User, "recipientUserId", "recipientUser", "userId");
hm(
  User,
  NotificationRecipient,
  "recipientUserId",
  "notificationRecipients",
  "userId",
);
module.exports = { sequelize, ...models };


