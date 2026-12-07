'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const initializeRole = require('./role.model');
const initializeUser = require('./user.model');
const initializeStaff = require('./staff.model');
const initializeAuthSession = require('./auth-session.model');
const initializeTrainer = require('./trainer.model');
const initializeMember = require('./member.model');
const initializeMembershipPlan = require('./membership-plan.model');
const initializeDailyPass = require('./daily-pass.model');
const initializePromotion = require('./promotion.model');
const initializeSubscription = require('./subscription.model');
const initializePayment = require('./payment.model');
const initializeGymMemberAttendance = require('./gym-member-attendance.model');
const initializeStaffWorkAttendance = require('./staff-work-attendance.model');
const initializeGymClass = require('./gym-class.model');
const initializeClassBooking = require('./class-booking.model');
const initializeClassAttendance = require('./class-attendance.model');
const initializeEquipment = require('./equipment.model');
const initializeExpenseCategory = require('./expense-category.model');
const initializeExpense = require('./expense.model');
const initializeStaffReport = require('./staff-report.model');
const initializeNotification = require('./notification.model');
const initializeNotificationRecipient = require('./notification-recipient.model');

const Role = initializeRole(sequelize, DataTypes);
const User = initializeUser(sequelize, DataTypes);
const Staff = initializeStaff(sequelize, DataTypes);
const AuthSession = initializeAuthSession(sequelize, DataTypes);
const Trainer = initializeTrainer(sequelize, DataTypes);
const Member = initializeMember(sequelize, DataTypes);
const MembershipPlan = initializeMembershipPlan(sequelize, DataTypes);
const DailyPass = initializeDailyPass(sequelize, DataTypes);
const Promotion = initializePromotion(sequelize, DataTypes);
const Subscription = initializeSubscription(sequelize, DataTypes);
const Payment = initializePayment(sequelize, DataTypes);
const GymMemberAttendance = initializeGymMemberAttendance(sequelize, DataTypes);
const StaffWorkAttendance = initializeStaffWorkAttendance(sequelize, DataTypes);
const GymClass = initializeGymClass(sequelize, DataTypes);
const ClassBooking = initializeClassBooking(sequelize, DataTypes);
const ClassAttendance = initializeClassAttendance(sequelize, DataTypes);
const Equipment = initializeEquipment(sequelize, DataTypes);
const ExpenseCategory = initializeExpenseCategory(sequelize, DataTypes);
const Expense = initializeExpense(sequelize, DataTypes);
const StaffReport = initializeStaffReport(sequelize, DataTypes);
const Notification = initializeNotification(sequelize, DataTypes);
const NotificationRecipient = initializeNotificationRecipient(sequelize, DataTypes);

// Auth & Staff
Role.hasMany(User, {
  foreignKey: 'roleId',
  sourceKey: 'roleId',
  as: 'users'
});

User.belongsTo(Role, {
  foreignKey: 'roleId',
  targetKey: 'roleId',
  as: 'role'
});

User.hasOne(Staff, {
  foreignKey: 'userId',
  sourceKey: 'userId',
  as: 'staff'
});

Staff.belongsTo(User, {
  foreignKey: 'userId',
  targetKey: 'userId',
  as: 'user'
});

User.hasMany(AuthSession, {
  foreignKey: 'userId',
  sourceKey: 'userId',
  as: 'authSessions'
});

AuthSession.belongsTo(User, {
  foreignKey: 'userId',
  targetKey: 'userId',
  as: 'user'
});

AuthSession.belongsTo(AuthSession, {
  foreignKey: 'replacedBySessionId',
  targetKey: 'sessionId',
  as: 'replacedBySession'
});

// Trainer & Staff Work Attendance
Staff.hasOne(Trainer, {
  foreignKey: 'staffId',
  sourceKey: 'staffId',
  as: 'trainer'
});

Trainer.belongsTo(Staff, {
  foreignKey: 'staffId',
  targetKey: 'staffId',
  as: 'staff'
});

Staff.hasMany(StaffWorkAttendance, {
  foreignKey: 'staffId',
  sourceKey: 'staffId',
  as: 'workAttendances'
});

StaffWorkAttendance.belongsTo(Staff, {
  foreignKey: 'staffId',
  targetKey: 'staffId',
  as: 'staff'
});

User.hasMany(StaffWorkAttendance, {
  foreignKey: 'recordedBy',
  sourceKey: 'userId',
  as: 'recordedStaffWorkAttendances'
});

StaffWorkAttendance.belongsTo(User, {
  foreignKey: 'recordedBy',
  targetKey: 'userId',
  as: 'recordedByUser'
});

// Members, Plans, Daily Passes, Promotions, Subscriptions & Payments
Member.hasMany(Subscription, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'subscriptions'
});

Subscription.belongsTo(Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

MembershipPlan.hasMany(Subscription, {
  foreignKey: 'planId',
  sourceKey: 'planId',
  as: 'subscriptions'
});

Subscription.belongsTo(MembershipPlan, {
  foreignKey: 'planId',
  targetKey: 'planId',
  as: 'plan'
});

Promotion.hasMany(Subscription, {
  foreignKey: 'promotionId',
  sourceKey: 'promotionId',
  as: 'subscriptions'
});

Subscription.belongsTo(Promotion, {
  foreignKey: 'promotionId',
  targetKey: 'promotionId',
  as: 'promotion'
});

Member.hasMany(Payment, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'payments'
});

Payment.belongsTo(Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

Subscription.hasMany(Payment, {
  foreignKey: 'subscriptionId',
  sourceKey: 'subscriptionId',
  as: 'payments'
});

Payment.belongsTo(Subscription, {
  foreignKey: 'subscriptionId',
  targetKey: 'subscriptionId',
  as: 'subscription'
});

DailyPass.hasMany(Payment, {
  foreignKey: 'dailyPassId',
  sourceKey: 'dailyPassId',
  as: 'payments'
});

Payment.belongsTo(DailyPass, {
  foreignKey: 'dailyPassId',
  targetKey: 'dailyPassId',
  as: 'dailyPass'
});

// Gym Member Attendance, Classes, Bookings & Class Attendance
Member.hasMany(GymMemberAttendance, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'gymAttendances'
});

GymMemberAttendance.belongsTo(Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

User.hasMany(GymMemberAttendance, {
  foreignKey: 'checkedInBy',
  sourceKey: 'userId',
  as: 'checkedInGymAttendances'
});

GymMemberAttendance.belongsTo(User, {
  foreignKey: 'checkedInBy',
  targetKey: 'userId',
  as: 'checkedInByUser'
});

User.hasMany(GymMemberAttendance, {
  foreignKey: 'checkedOutBy',
  sourceKey: 'userId',
  as: 'checkedOutGymAttendances'
});

GymMemberAttendance.belongsTo(User, {
  foreignKey: 'checkedOutBy',
  targetKey: 'userId',
  as: 'checkedOutByUser'
});

Trainer.hasMany(GymClass, {
  foreignKey: 'trainerId',
  sourceKey: 'trainerId',
  as: 'classes'
});

GymClass.belongsTo(Trainer, {
  foreignKey: 'trainerId',
  targetKey: 'trainerId',
  as: 'trainer'
});

User.hasMany(GymClass, {
  foreignKey: 'createdBy',
  sourceKey: 'userId',
  as: 'createdClasses'
});

GymClass.belongsTo(User, {
  foreignKey: 'createdBy',
  targetKey: 'userId',
  as: 'creator'
});

GymClass.hasMany(ClassBooking, {
  foreignKey: 'classId',
  sourceKey: 'classId',
  as: 'bookings'
});

ClassBooking.belongsTo(GymClass, {
  foreignKey: 'classId',
  targetKey: 'classId',
  as: 'gymClass'
});

Member.hasMany(ClassBooking, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'classBookings'
});

ClassBooking.belongsTo(Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

User.hasMany(ClassBooking, {
  foreignKey: 'bookedBy',
  sourceKey: 'userId',
  as: 'bookedClassBookings'
});

ClassBooking.belongsTo(User, {
  foreignKey: 'bookedBy',
  targetKey: 'userId',
  as: 'bookedByUser'
});

User.hasMany(ClassBooking, {
  foreignKey: 'cancelledBy',
  sourceKey: 'userId',
  as: 'cancelledClassBookings'
});

ClassBooking.belongsTo(User, {
  foreignKey: 'cancelledBy',
  targetKey: 'userId',
  as: 'cancelledByUser'
});

GymClass.hasMany(ClassAttendance, {
  foreignKey: 'classId',
  sourceKey: 'classId',
  as: 'attendances'
});

ClassAttendance.belongsTo(GymClass, {
  foreignKey: 'classId',
  targetKey: 'classId',
  as: 'gymClass'
});

Member.hasMany(ClassAttendance, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'classAttendances'
});

ClassAttendance.belongsTo(Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

ClassBooking.hasOne(ClassAttendance, {
  foreignKey: 'bookingId',
  sourceKey: 'bookingId',
  as: 'attendance'
});

ClassAttendance.belongsTo(ClassBooking, {
  foreignKey: 'bookingId',
  targetKey: 'bookingId',
  as: 'booking'
});

User.hasMany(ClassAttendance, {
  foreignKey: 'recordedBy',
  sourceKey: 'userId',
  as: 'recordedClassAttendances'
});

ClassAttendance.belongsTo(User, {
  foreignKey: 'recordedBy',
  targetKey: 'userId',
  as: 'recordedByUser'
});

// Expense Categories & Expenses
ExpenseCategory.hasMany(Expense, {
  foreignKey: 'categoryId',
  sourceKey: 'categoryId',
  as: 'expenses'
});

Expense.belongsTo(ExpenseCategory, {
  foreignKey: 'categoryId',
  targetKey: 'categoryId',
  as: 'category'
});

User.hasMany(Expense, {
  foreignKey: 'recordedBy',
  sourceKey: 'userId',
  as: 'recordedExpenses'
});

Expense.belongsTo(User, {
  foreignKey: 'recordedBy',
  targetKey: 'userId',
  as: 'recordedByUser'
});

// Staff Reports, Notifications & Notification Recipients
User.hasMany(StaffReport, {
  foreignKey: 'submittedByUserId',
  sourceKey: 'userId',
  as: 'submittedReports'
});

StaffReport.belongsTo(User, {
  foreignKey: 'submittedByUserId',
  targetKey: 'userId',
  as: 'submittedByUser'
});

GymClass.hasMany(StaffReport, {
  foreignKey: 'relatedClassId',
  sourceKey: 'classId',
  as: 'reports'
});

StaffReport.belongsTo(GymClass, {
  foreignKey: 'relatedClassId',
  targetKey: 'classId',
  as: 'relatedClass'
});

User.hasMany(StaffReport, {
  foreignKey: 'reviewedByUserId',
  sourceKey: 'userId',
  as: 'reviewedReports'
});

StaffReport.belongsTo(User, {
  foreignKey: 'reviewedByUserId',
  targetKey: 'userId',
  as: 'reviewedByUser'
});

User.hasMany(Notification, {
  foreignKey: 'createdByUserId',
  sourceKey: 'userId',
  as: 'createdNotifications'
});

Notification.belongsTo(User, {
  foreignKey: 'createdByUserId',
  targetKey: 'userId',
  as: 'creator'
});

Member.hasMany(Notification, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'notifications'
});

Notification.belongsTo(Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

Subscription.hasMany(Notification, {
  foreignKey: 'subscriptionId',
  sourceKey: 'subscriptionId',
  as: 'notifications'
});

Notification.belongsTo(Subscription, {
  foreignKey: 'subscriptionId',
  targetKey: 'subscriptionId',
  as: 'subscription'
});

StaffReport.hasMany(Notification, {
  foreignKey: 'reportId',
  sourceKey: 'reportId',
  as: 'notifications'
});

Notification.belongsTo(StaffReport, {
  foreignKey: 'reportId',
  targetKey: 'reportId',
  as: 'report'
});

GymClass.hasMany(Notification, {
  foreignKey: 'relatedClassId',
  sourceKey: 'classId',
  as: 'notifications'
});

Notification.belongsTo(GymClass, {
  foreignKey: 'relatedClassId',
  targetKey: 'classId',
  as: 'relatedClass'
});

Notification.hasMany(NotificationRecipient, {
  foreignKey: 'notificationId',
  sourceKey: 'notificationId',
  as: 'recipients'
});

NotificationRecipient.belongsTo(Notification, {
  foreignKey: 'notificationId',
  targetKey: 'notificationId',
  as: 'notification'
});

User.hasMany(NotificationRecipient, {
  foreignKey: 'recipientUserId',
  sourceKey: 'userId',
  as: 'receivedNotifications'
});

NotificationRecipient.belongsTo(User, {
  foreignKey: 'recipientUserId',
  targetKey: 'userId',
  as: 'recipientUser'
});

module.exports = {
  sequelize,
  Role,
  User,
  Staff,
  AuthSession,
  Trainer,
  Member,
  MembershipPlan,
  DailyPass,
  Promotion,
  Subscription,
  Payment,
  GymMemberAttendance,
  StaffWorkAttendance,
  GymClass,
  ClassBooking,
  ClassAttendance,
  Equipment,
  ExpenseCategory,
  Expense,
  StaffReport,
  Notification,
  NotificationRecipient
};