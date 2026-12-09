'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const initializeRole = require('./role.model');
const initializeUser = require('./user.model');
const initializeStaff = require('./staff.model');
const initializeAuthSession = require('./auth-session.model');
const initializeTrainer = require('./trainer.model');
const initializeMember = require('./member.model');
const initializeGuest = require('./guest.model');
const initializeMembershipPlan = require('./membershipPlan.model');
const initializeDailyPass = require('./dailyPass.model');
const initializePromotion = require('./promotion.model');
const initializePendingRegistration = require('./pendingRegistration.model');
const initializeSubscription = require('./subscription.model');
const initializePayment = require('./payment.model');
const initializeGymClass = require('./gymClass.model');
const initializeClassBooking = require('./classBooking.model');
const initializeClassAttendance = require('./classAttendance.model');
const initializeGymMemberAttendance = require('./gymMemberAttendance.model');
const initializeStaffWorkAttendance = require('./staffWorkAttendance.model');
const initializeEquipment = require('./equipment.model');
const initializeExpenseCategory = require('./expenseCategory.model');
const initializeExpense = require('./expense.model');
const initializeStaffReport = require('./staffReport.model');
const initializeNotification = require('./notification.model');
const initializeNotificationRecipient = require('./notificationRecipient.model');

const Role = initializeRole(sequelize, DataTypes);
const User = initializeUser(sequelize, DataTypes);
const Staff = initializeStaff(sequelize, DataTypes);
const AuthSession = initializeAuthSession(sequelize, DataTypes);
const Trainer = initializeTrainer(sequelize, DataTypes);
const Member = initializeMember(sequelize, DataTypes);
const Guest = initializeGuest(sequelize, DataTypes);
const MembershipPlan = initializeMembershipPlan(sequelize, DataTypes);
const DailyPass = initializeDailyPass(sequelize, DataTypes);
const Promotion = initializePromotion(sequelize, DataTypes);
const PendingRegistration = initializePendingRegistration(sequelize, DataTypes);
const Subscription = initializeSubscription(sequelize, DataTypes);
const Payment = initializePayment(sequelize, DataTypes);
const GymClass = initializeGymClass(sequelize, DataTypes);
const ClassBooking = initializeClassBooking(sequelize, DataTypes);
const ClassAttendance = initializeClassAttendance(sequelize, DataTypes);
const GymMemberAttendance = initializeGymMemberAttendance(sequelize, DataTypes);
const StaffWorkAttendance = initializeStaffWorkAttendance(sequelize, DataTypes);
const Equipment = initializeEquipment(sequelize, DataTypes);
const ExpenseCategory = initializeExpenseCategory(sequelize, DataTypes);
const Expense = initializeExpense(sequelize, DataTypes);
const StaffReport = initializeStaffReport(sequelize, DataTypes);
const Notification = initializeNotification(sequelize, DataTypes);
const NotificationRecipient = initializeNotificationRecipient(sequelize, DataTypes);

// Role <-> User
Role.hasMany(User, {
  foreignKey: 'role_id',
  sourceKey: 'role_id',
  as: 'users',
});
User.belongsTo(Role, {
  foreignKey: 'role_id',
  targetKey: 'role_id',
  as: 'role',
});

// User <-> AuthSession (self-referencing replacedBySession)
User.hasMany(AuthSession, {
  foreignKey: 'user_id',
  sourceKey: 'user_id',
  as: 'authSessions',
});
AuthSession.belongsTo(User, {
  foreignKey: 'user_id',
  targetKey: 'user_id',
  as: 'user',
});
AuthSession.belongsTo(AuthSession, {
  foreignKey: 'replaced_by_session_id',
  targetKey: 'session_id',
  as: 'replacedBySession',
});

// User <-> Staff <-> Trainer
User.hasOne(Staff, {
  foreignKey: 'user_id',
  sourceKey: 'user_id',
  as: 'staff',
});
Staff.belongsTo(User, {
  foreignKey: 'user_id',
  targetKey: 'user_id',
  as: 'user',
});

Staff.hasOne(Trainer, {
  foreignKey: 'staff_id',
  sourceKey: 'staff_id',
  as: 'trainer',
});
Trainer.belongsTo(Staff, {
  foreignKey: 'staff_id',
  targetKey: 'staff_id',
  as: 'staff',
});

// PendingRegistration associations
MembershipPlan.hasMany(PendingRegistration, {
  foreignKey: 'plan_id',
  sourceKey: 'plan_id',
  as: 'pendingRegistrations',
});
PendingRegistration.belongsTo(MembershipPlan, {
  foreignKey: 'plan_id',
  targetKey: 'plan_id',
  as: 'plan',
});

Promotion.hasMany(PendingRegistration, {
  foreignKey: 'promotion_id',
  sourceKey: 'promotion_id',
  as: 'pendingRegistrations',
});
PendingRegistration.belongsTo(Promotion, {
  foreignKey: 'promotion_id',
  targetKey: 'promotion_id',
  as: 'promotion',
});

Member.hasMany(PendingRegistration, {
  foreignKey: 'completed_member_id',
  sourceKey: 'member_id',
  as: 'completedRegistrations',
});
PendingRegistration.belongsTo(Member, {
  foreignKey: 'completed_member_id',
  targetKey: 'member_id',
  as: 'completedMember',
});

Subscription.hasOne(PendingRegistration, {
  foreignKey: 'completed_subscription_id',
  sourceKey: 'subscription_id',
  as: 'pendingRegistration',
});
PendingRegistration.belongsTo(Subscription, {
  foreignKey: 'completed_subscription_id',
  targetKey: 'subscription_id',
  as: 'completedSubscription',
});

User.hasMany(PendingRegistration, {
  foreignKey: 'recorded_by',
  sourceKey: 'user_id',
  as: 'recordedPendingRegistrations',
});
PendingRegistration.belongsTo(User, {
  foreignKey: 'recorded_by',
  targetKey: 'user_id',
  as: 'recorder',
});

// Member & MembershipPlan & Promotion <-> Subscription
Member.hasMany(Subscription, {
  foreignKey: 'member_id',
  sourceKey: 'member_id',
  as: 'subscriptions',
});
Subscription.belongsTo(Member, {
  foreignKey: 'member_id',
  targetKey: 'member_id',
  as: 'member',
});

MembershipPlan.hasMany(Subscription, {
  foreignKey: 'plan_id',
  sourceKey: 'plan_id',
  as: 'subscriptions',
});
Subscription.belongsTo(MembershipPlan, {
  foreignKey: 'plan_id',
  targetKey: 'plan_id',
  as: 'plan',
});

Promotion.hasMany(Subscription, {
  foreignKey: 'promotion_id',
  sourceKey: 'promotion_id',
  as: 'subscriptions',
});
Subscription.belongsTo(Promotion, {
  foreignKey: 'promotion_id',
  targetKey: 'promotion_id',
  as: 'promotion',
});

// Payment associations (Member, Guest, Subscription, DailyPass)
Member.hasMany(Payment, {
  foreignKey: 'member_id',
  sourceKey: 'member_id',
  as: 'payments',
});
Payment.belongsTo(Member, {
  foreignKey: 'member_id',
  targetKey: 'member_id',
  as: 'member',
});

Guest.hasMany(Payment, {
  foreignKey: 'guest_id',
  sourceKey: 'guest_id',
  as: 'payments',
});
Payment.belongsTo(Guest, {
  foreignKey: 'guest_id',
  targetKey: 'guest_id',
  as: 'guest',
});

Subscription.hasMany(Payment, {
  foreignKey: 'subscription_id',
  sourceKey: 'subscription_id',
  as: 'payments',
});
Payment.belongsTo(Subscription, {
  foreignKey: 'subscription_id',
  targetKey: 'subscription_id',
  as: 'subscription',
});

DailyPass.hasMany(Payment, {
  foreignKey: 'daily_pass_id',
  sourceKey: 'daily_pass_id',
  as: 'payments',
});
Payment.belongsTo(DailyPass, {
  foreignKey: 'daily_pass_id',
  targetKey: 'daily_pass_id',
  as: 'dailyPass',
});

// Trainer & User <-> GymClass
Trainer.hasMany(GymClass, {
  foreignKey: 'trainer_id',
  sourceKey: 'trainer_id',
  as: 'classes',
});
GymClass.belongsTo(Trainer, {
  foreignKey: 'trainer_id',
  targetKey: 'trainer_id',
  as: 'trainer',
});

User.hasMany(GymClass, {
  foreignKey: 'created_by',
  sourceKey: 'user_id',
  as: 'createdClasses',
});
GymClass.belongsTo(User, {
  foreignKey: 'created_by',
  targetKey: 'user_id',
  as: 'creator',
});

// GymClass, Member, User <-> ClassBooking
GymClass.hasMany(ClassBooking, {
  foreignKey: 'class_id',
  sourceKey: 'class_id',
  as: 'bookings',
});
ClassBooking.belongsTo(GymClass, {
  foreignKey: 'class_id',
  targetKey: 'class_id',
  as: 'gymClass',
});

Member.hasMany(ClassBooking, {
  foreignKey: 'member_id',
  sourceKey: 'member_id',
  as: 'classBookings',
});
ClassBooking.belongsTo(Member, {
  foreignKey: 'member_id',
  targetKey: 'member_id',
  as: 'member',
});

User.hasMany(ClassBooking, {
  foreignKey: 'booked_by',
  sourceKey: 'user_id',
  as: 'bookedClassBookings',
});
ClassBooking.belongsTo(User, {
  foreignKey: 'booked_by',
  targetKey: 'user_id',
  as: 'bookedByUser',
});

User.hasMany(ClassBooking, {
  foreignKey: 'cancelled_by',
  sourceKey: 'user_id',
  as: 'cancelledClassBookings',
});
ClassBooking.belongsTo(User, {
  foreignKey: 'cancelled_by',
  targetKey: 'user_id',
  as: 'cancelledByUser',
});

// GymClass, Member, Guest, ClassBooking, User <-> ClassAttendance
GymClass.hasMany(ClassAttendance, {
  foreignKey: 'class_id',
  sourceKey: 'class_id',
  as: 'classAttendances',
});
ClassAttendance.belongsTo(GymClass, {
  foreignKey: 'class_id',
  targetKey: 'class_id',
  as: 'gymClass',
});

Member.hasMany(ClassAttendance, {
  foreignKey: 'member_id',
  sourceKey: 'member_id',
  as: 'classAttendances',
});
ClassAttendance.belongsTo(Member, {
  foreignKey: 'member_id',
  targetKey: 'member_id',
  as: 'member',
});

Guest.hasMany(ClassAttendance, {
  foreignKey: 'guest_id',
  sourceKey: 'guest_id',
  as: 'classAttendances',
});
ClassAttendance.belongsTo(Guest, {
  foreignKey: 'guest_id',
  targetKey: 'guest_id',
  as: 'guest',
});

ClassBooking.hasOne(ClassAttendance, {
  foreignKey: 'booking_id',
  sourceKey: 'booking_id',
  as: 'attendance',
});
ClassAttendance.belongsTo(ClassBooking, {
  foreignKey: 'booking_id',
  targetKey: 'booking_id',
  as: 'booking',
});

User.hasMany(ClassAttendance, {
  foreignKey: 'recorded_by',
  sourceKey: 'user_id',
  as: 'recordedClassAttendances',
});
ClassAttendance.belongsTo(User, {
  foreignKey: 'recorded_by',
  targetKey: 'user_id',
  as: 'recordedByUser',
});

// Member & User <-> GymMemberAttendance
Member.hasMany(GymMemberAttendance, {
  foreignKey: 'member_id',
  sourceKey: 'member_id',
  as: 'gymAttendances',
});
GymMemberAttendance.belongsTo(Member, {
  foreignKey: 'member_id',
  targetKey: 'member_id',
  as: 'member',
});

User.hasMany(GymMemberAttendance, {
  foreignKey: 'checked_in_by',
  sourceKey: 'user_id',
  as: 'checkedInGymMembers',
});
GymMemberAttendance.belongsTo(User, {
  foreignKey: 'checked_in_by',
  targetKey: 'user_id',
  as: 'checkedInByUser',
});

User.hasMany(GymMemberAttendance, {
  foreignKey: 'checked_out_by',
  sourceKey: 'user_id',
  as: 'checkedOutGymMembers',
});
GymMemberAttendance.belongsTo(User, {
  foreignKey: 'checked_out_by',
  targetKey: 'user_id',
  as: 'checkedOutByUser',
});

// Staff & User <-> StaffWorkAttendance
Staff.hasMany(StaffWorkAttendance, {
  foreignKey: 'staff_id',
  sourceKey: 'staff_id',
  as: 'workAttendances',
});
StaffWorkAttendance.belongsTo(Staff, {
  foreignKey: 'staff_id',
  targetKey: 'staff_id',
  as: 'staff',
});

User.hasMany(StaffWorkAttendance, {
  foreignKey: 'recorded_by',
  sourceKey: 'user_id',
  as: 'recordedStaffAttendances',
});
StaffWorkAttendance.belongsTo(User, {
  foreignKey: 'recorded_by',
  targetKey: 'user_id',
  as: 'recordedByUser',
});

// ExpenseCategory & User <-> Expense
ExpenseCategory.hasMany(Expense, {
  foreignKey: 'category_id',
  sourceKey: 'category_id',
  as: 'expenses',
});
Expense.belongsTo(ExpenseCategory, {
  foreignKey: 'category_id',
  targetKey: 'category_id',
  as: 'category',
});

User.hasMany(Expense, {
  foreignKey: 'recorded_by',
  sourceKey: 'user_id',
  as: 'recordedExpenses',
});
Expense.belongsTo(User, {
  foreignKey: 'recorded_by',
  targetKey: 'user_id',
  as: 'recordedByUser',
});

// User & GymClass <-> StaffReport
User.hasMany(StaffReport, {
  foreignKey: 'submitted_by_user_id',
  sourceKey: 'user_id',
  as: 'submittedReports',
});
StaffReport.belongsTo(User, {
  foreignKey: 'submitted_by_user_id',
  targetKey: 'user_id',
  as: 'submittedByUser',
});

User.hasMany(StaffReport, {
  foreignKey: 'reviewed_by_user_id',
  sourceKey: 'user_id',
  as: 'reviewedReports',
});
StaffReport.belongsTo(User, {
  foreignKey: 'reviewed_by_user_id',
  targetKey: 'user_id',
  as: 'reviewedByUser',
});

GymClass.hasMany(StaffReport, {
  foreignKey: 'related_class_id',
  sourceKey: 'class_id',
  as: 'reports',
});
StaffReport.belongsTo(GymClass, {
  foreignKey: 'related_class_id',
  targetKey: 'class_id',
  as: 'relatedClass',
});

// Notification & NotificationRecipient associations
User.hasMany(Notification, {
  foreignKey: 'created_by_user_id',
  sourceKey: 'user_id',
  as: 'createdNotifications',
});
Notification.belongsTo(User, {
  foreignKey: 'created_by_user_id',
  targetKey: 'user_id',
  as: 'creator',
});

Member.hasMany(Notification, {
  foreignKey: 'member_id',
  sourceKey: 'member_id',
  as: 'notifications',
});
Notification.belongsTo(Member, {
  foreignKey: 'member_id',
  targetKey: 'member_id',
  as: 'member',
});

Subscription.hasMany(Notification, {
  foreignKey: 'subscription_id',
  sourceKey: 'subscription_id',
  as: 'notifications',
});
Notification.belongsTo(Subscription, {
  foreignKey: 'subscription_id',
  targetKey: 'subscription_id',
  as: 'subscription',
});

StaffReport.hasMany(Notification, {
  foreignKey: 'report_id',
  sourceKey: 'report_id',
  as: 'notifications',
});
Notification.belongsTo(StaffReport, {
  foreignKey: 'report_id',
  targetKey: 'report_id',
  as: 'report',
});

GymClass.hasMany(Notification, {
  foreignKey: 'related_class_id',
  sourceKey: 'class_id',
  as: 'notifications',
});
Notification.belongsTo(GymClass, {
  foreignKey: 'related_class_id',
  targetKey: 'class_id',
  as: 'relatedClass',
});

Notification.hasMany(NotificationRecipient, {
  foreignKey: 'notification_id',
  sourceKey: 'notification_id',
  as: 'recipients',
});
NotificationRecipient.belongsTo(Notification, {
  foreignKey: 'notification_id',
  targetKey: 'notification_id',
  as: 'notification',
});

User.hasMany(NotificationRecipient, {
  foreignKey: 'recipient_user_id',
  sourceKey: 'user_id',
  as: 'receivedNotifications',
});
NotificationRecipient.belongsTo(User, {
  foreignKey: 'recipient_user_id',
  targetKey: 'user_id',
  as: 'recipientUser',
});

module.exports = {
  sequelize,
  Role,
  User,
  Staff,
  AuthSession,
  Trainer,
  Member,
  Guest,
  MembershipPlan,
  DailyPass,
  Promotion,
  PendingRegistration,
  Subscription,
  Payment,
  GymClass,
  ClassBooking,
  ClassAttendance,
  GymMemberAttendance,
  StaffWorkAttendance,
  Equipment,
  ExpenseCategory,
  Expense,
  StaffReport,
  Notification,
  NotificationRecipient,
};