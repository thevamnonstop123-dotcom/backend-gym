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

function hasAttr(model, attrName) {
  return Boolean(
    model &&
      model.rawAttributes &&
      Object.prototype.hasOwnProperty.call(model.rawAttributes, attrName) &&
      model.rawAttributes[attrName]
  );
}

function safeHasMany(source, target, options) {
  if (!source || !target || !options || !hasAttr(target, options.foreignKey)) {
    return;
  }
  try {
    source.hasMany(target, options);
  } catch (err) {
    console.warn(`[safeHasMany skipped] ${options.as || target.name}:`, err.message);
  }
}

function safeHasOne(source, target, options) {
  if (!source || !target || !options || !hasAttr(target, options.foreignKey)) {
    return;
  }
  try {
    source.hasOne(target, options);
  } catch (err) {
    console.warn(`[safeHasOne skipped] ${options.as || target.name}:`, err.message);
  }
}

function safeBelongsTo(source, target, options) {
  if (!source || !target || !options || !hasAttr(source, options.foreignKey)) {
    return;
  }
  try {
    source.belongsTo(target, options);
  } catch (err) {
    console.warn(`[safeBelongsTo skipped] ${options.as || target.name}:`, err.message);
  }
}

// Auth & Staff
safeHasMany(Role, User, {
  foreignKey: 'roleId',
  sourceKey: 'roleId',
  as: 'users'
});

safeBelongsTo(User, Role, {
  foreignKey: 'roleId',
  targetKey: 'roleId',
  as: 'role'
});

safeHasOne(User, Staff, {
  foreignKey: 'userId',
  sourceKey: 'userId',
  as: 'staff'
});

safeBelongsTo(Staff, User, {
  foreignKey: 'userId',
  targetKey: 'userId',
  as: 'user'
});

safeHasMany(User, AuthSession, {
  foreignKey: 'userId',
  sourceKey: 'userId',
  as: 'authSessions'
});

safeBelongsTo(AuthSession, User, {
  foreignKey: 'userId',
  targetKey: 'userId',
  as: 'user'
});

safeBelongsTo(AuthSession, AuthSession, {
  foreignKey: 'replacedBySessionId',
  targetKey: 'sessionId',
  as: 'replacedBySession'
});

// Trainer & Staff Work Attendance
safeHasOne(Staff, Trainer, {
  foreignKey: 'staffId',
  sourceKey: 'staffId',
  as: 'trainer'
});

safeBelongsTo(Trainer, Staff, {
  foreignKey: 'staffId',
  targetKey: 'staffId',
  as: 'staff'
});

safeHasMany(Staff, StaffWorkAttendance, {
  foreignKey: 'staffId',
  sourceKey: 'staffId',
  as: 'workAttendances'
});

safeBelongsTo(StaffWorkAttendance, Staff, {
  foreignKey: 'staffId',
  targetKey: 'staffId',
  as: 'staff'
});

safeHasMany(User, StaffWorkAttendance, {
  foreignKey: 'recordedBy',
  sourceKey: 'userId',
  as: 'recordedStaffWorkAttendances'
});

safeBelongsTo(StaffWorkAttendance, User, {
  foreignKey: 'recordedBy',
  targetKey: 'userId',
  as: 'recordedByUser'
});

// Members, Plans, Daily Passes, Promotions, Subscriptions & Payments
safeHasMany(Member, Subscription, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'subscriptions'
});

safeBelongsTo(Subscription, Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

safeHasMany(MembershipPlan, Subscription, {
  foreignKey: 'planId',
  sourceKey: 'planId',
  as: 'subscriptions'
});

safeBelongsTo(Subscription, MembershipPlan, {
  foreignKey: 'planId',
  targetKey: 'planId',
  as: 'plan'
});

safeHasMany(Promotion, Subscription, {
  foreignKey: 'promotionId',
  sourceKey: 'promotionId',
  as: 'subscriptions'
});

safeBelongsTo(Subscription, Promotion, {
  foreignKey: 'promotionId',
  targetKey: 'promotionId',
  as: 'promotion'
});

safeHasMany(Member, Payment, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'payments'
});

safeBelongsTo(Payment, Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

safeHasMany(Subscription, Payment, {
  foreignKey: 'subscriptionId',
  sourceKey: 'subscriptionId',
  as: 'payments'
});

safeBelongsTo(Payment, Subscription, {
  foreignKey: 'subscriptionId',
  targetKey: 'subscriptionId',
  as: 'subscription'
});

safeHasMany(DailyPass, Payment, {
  foreignKey: 'dailyPassId',
  sourceKey: 'dailyPassId',
  as: 'dailyPassPayments'
});

safeBelongsTo(Payment, DailyPass, {
  foreignKey: 'dailyPassId',
  targetKey: 'dailyPassId',
  as: 'dailyPass'
});

// Gym Member Attendance, Classes, Bookings & Class Attendance
safeHasMany(Member, GymMemberAttendance, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'gymAttendances'
});

safeBelongsTo(GymMemberAttendance, Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

safeHasMany(User, GymMemberAttendance, {
  foreignKey: 'checkedInBy',
  sourceKey: 'userId',
  as: 'checkedInGymAttendances'
});

safeBelongsTo(GymMemberAttendance, User, {
  foreignKey: 'checkedInBy',
  targetKey: 'userId',
  as: 'checkedInByUser'
});

safeHasMany(User, GymMemberAttendance, {
  foreignKey: 'checkedOutBy',
  sourceKey: 'userId',
  as: 'checkedOutGymAttendances'
});

safeBelongsTo(GymMemberAttendance, User, {
  foreignKey: 'checkedOutBy',
  targetKey: 'userId',
  as: 'checkedOutByUser'
});

safeHasMany(Trainer, GymClass, {
  foreignKey: 'trainerId',
  sourceKey: 'trainerId',
  as: 'classes'
});

safeBelongsTo(GymClass, Trainer, {
  foreignKey: 'trainerId',
  targetKey: 'trainerId',
  as: 'trainer'
});

safeHasMany(User, GymClass, {
  foreignKey: 'createdBy',
  sourceKey: 'userId',
  as: 'createdClasses'
});

safeBelongsTo(GymClass, User, {
  foreignKey: 'createdBy',
  targetKey: 'userId',
  as: 'creator'
});

safeHasMany(GymClass, ClassBooking, {
  foreignKey: 'classId',
  sourceKey: 'classId',
  as: 'bookings'
});

safeBelongsTo(ClassBooking, GymClass, {
  foreignKey: 'classId',
  targetKey: 'classId',
  as: 'gymClass'
});

safeHasMany(Member, ClassBooking, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'classBookings'
});

safeBelongsTo(ClassBooking, Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

safeHasMany(User, ClassBooking, {
  foreignKey: 'bookedBy',
  sourceKey: 'userId',
  as: 'bookedClassBookings'
});

safeBelongsTo(ClassBooking, User, {
  foreignKey: 'bookedBy',
  targetKey: 'userId',
  as: 'bookedByUser'
});

safeHasMany(User, ClassBooking, {
  foreignKey: 'cancelledBy',
  sourceKey: 'userId',
  as: 'cancelledClassBookings'
});

safeBelongsTo(ClassBooking, User, {
  foreignKey: 'cancelledBy',
  targetKey: 'userId',
  as: 'cancelledByUser'
});

safeHasMany(GymClass, ClassAttendance, {
  foreignKey: 'classId',
  sourceKey: 'classId',
  as: 'attendances'
});

safeBelongsTo(ClassAttendance, GymClass, {
  foreignKey: 'classId',
  targetKey: 'classId',
  as: 'gymClass'
});

safeHasMany(Member, ClassAttendance, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'classAttendances'
});

safeBelongsTo(ClassAttendance, Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

safeHasMany(ClassBooking, ClassAttendance, {
  foreignKey: 'bookingId',
  sourceKey: 'bookingId',
  as: 'attendances'
});

safeBelongsTo(ClassAttendance, ClassBooking, {
  foreignKey: 'bookingId',
  targetKey: 'bookingId',
  as: 'booking'
});

safeHasMany(User, ClassAttendance, {
  foreignKey: 'recordedBy',
  sourceKey: 'userId',
  as: 'recordedClassAttendances'
});

safeBelongsTo(ClassAttendance, User, {
  foreignKey: 'recordedBy',
  targetKey: 'userId',
  as: 'recordedByUser'
});

// Expense Categories & Expenses
safeHasMany(ExpenseCategory, Expense, {
  foreignKey: 'categoryId',
  sourceKey: 'categoryId',
  as: 'expenses'
});

safeBelongsTo(Expense, ExpenseCategory, {
  foreignKey: 'categoryId',
  targetKey: 'categoryId',
  as: 'category'
});

safeHasMany(User, Expense, {
  foreignKey: 'recordedBy',
  sourceKey: 'userId',
  as: 'recordedExpenses'
});

safeBelongsTo(Expense, User, {
  foreignKey: 'recordedBy',
  targetKey: 'userId',
  as: 'recordedByUser'
});

// Staff Reports, Notifications & Notification Recipients
safeHasMany(User, StaffReport, {
  foreignKey: 'submittedByUserId',
  sourceKey: 'userId',
  as: 'submittedReports'
});

safeBelongsTo(StaffReport, User, {
  foreignKey: 'submittedByUserId',
  targetKey: 'userId',
  as: 'submittedByUser'
});

safeHasMany(GymClass, StaffReport, {
  foreignKey: 'relatedClassId',
  sourceKey: 'classId',
  as: 'reports'
});

safeBelongsTo(StaffReport, GymClass, {
  foreignKey: 'relatedClassId',
  targetKey: 'classId',
  as: 'relatedClass'
});

safeHasMany(User, StaffReport, {
  foreignKey: 'reviewedByUserId',
  sourceKey: 'userId',
  as: 'reviewedReports'
});

safeBelongsTo(StaffReport, User, {
  foreignKey: 'reviewedByUserId',
  targetKey: 'userId',
  as: 'reviewedByUser'
});

safeHasMany(User, Notification, {
  foreignKey: 'createdByUserId',
  sourceKey: 'userId',
  as: 'createdNotifications'
});

safeBelongsTo(Notification, User, {
  foreignKey: 'createdByUserId',
  targetKey: 'userId',
  as: 'creator'
});

safeHasMany(Member, Notification, {
  foreignKey: 'memberId',
  sourceKey: 'memberId',
  as: 'notifications'
});

safeBelongsTo(Notification, Member, {
  foreignKey: 'memberId',
  targetKey: 'memberId',
  as: 'member'
});

safeHasMany(Subscription, Notification, {
  foreignKey: 'subscriptionId',
  sourceKey: 'subscriptionId',
  as: 'notifications'
});

safeBelongsTo(Notification, Subscription, {
  foreignKey: 'subscriptionId',
  targetKey: 'subscriptionId',
  as: 'subscription'
});

safeHasMany(StaffReport, Notification, {
  foreignKey: 'reportId',
  sourceKey: 'reportId',
  as: 'notifications'
});

safeBelongsTo(Notification, StaffReport, {
  foreignKey: 'reportId',
  targetKey: 'reportId',
  as: 'report'
});

safeHasMany(GymClass, Notification, {
  foreignKey: 'relatedClassId',
  sourceKey: 'classId',
  as: 'notifications'
});

safeBelongsTo(Notification, GymClass, {
  foreignKey: 'relatedClassId',
  targetKey: 'classId',
  as: 'relatedClass'
});

safeHasMany(Notification, NotificationRecipient, {
  foreignKey: 'notificationId',
  sourceKey: 'notificationId',
  as: 'recipients'
});

safeBelongsTo(NotificationRecipient, Notification, {
  foreignKey: 'notificationId',
  targetKey: 'notificationId',
  as: 'notification'
});

safeHasMany(User, NotificationRecipient, {
  foreignKey: 'recipientUserId',
  sourceKey: 'userId',
  as: 'receivedNotifications'
});

safeBelongsTo(NotificationRecipient, User, {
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
