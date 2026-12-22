'use strict';

const express = require('express');
const cors = require('cors');
const { createCorsOptions } = require('./config/cors');
const { createSecurityHeaders, preventSensitiveCaching } = require('./middleware/security-headers');
const authRoutes = require('./routes/auth.routes');
const healthRoutes = require('./routes/health.routes');
const roleRoutes = require('./routes/role.routes');
const staffRoutes = require('./routes/staff.routes');
const userRoutes = require('./routes/user.routes');
const membershipPlanRoutes = require('./routes/membershipPlan.routes');
const membershipSettingsRoutes = require('./routes/membershipSettings.routes');
const memberRoutes = require('./routes/member.routes');
const memberLifecycleRoutes = require('./routes/memberLifecycle.routes');
const paymentRoutes = require('./routes/payment.routes');
const subscriptionRoutes = require('./routes/subscription.routes');
const dailyPassTransactionRoutes = require('./routes/dailyPass.routes');
const receiptRoutes = require('./routes/receipt.routes');
const gymAttendanceRoutes = require('./routes/gym-attendance.routes');
const staffAttendanceRoutes = require('./routes/staff-attendance.routes');
const classScheduleRoutes = require('./routes/class-schedule.routes');
const classBookingRoutes = require('./routes/class-booking.routes');
const classAttendanceRoutes = require('./routes/class-attendance.routes');
const dailyPassRoutes = require('./routes/dailyPassPlan.routes');
const promotionRoutes = require('./routes/promotion.routes');
const historyAnalyticsRoutes = require('./routes/historyAnalytics.routes');
const equipmentRoutes = require('./routes/equipment.routes');
const expenseCategoryRoutes = require('./routes/expense-category.routes');
const expenseRoutes = require('./routes/expense.routes');
const reportRoutes = require('./routes/report.routes');
const sanitizeTeammateErrors = require('./middleware/sanitize-teammate-errors');
const notFound = require('./middleware/error/not-found');
const errorHandler = require('./middleware/error/error-handler');

function createApp({
  corsOptions = createCorsOptions(),
  authRouter = authRoutes,
  securityHeaders = createSecurityHeaders()
} = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', false);
  app.use(securityHeaders);
  app.use(cors(corsOptions));
  app.use(preventSensitiveCaching);
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/auth', authRouter);
  app.use('/api/health', healthRoutes);
  app.use('/api/roles', roleRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/plans', membershipPlanRoutes);
  app.use('/api/membership-plans', membershipPlanRoutes);
  app.use('/api/membership-settings', membershipSettingsRoutes);
  app.use('/api/members', sanitizeTeammateErrors, memberLifecycleRoutes);
  app.use('/api/members', sanitizeTeammateErrors, memberRoutes);
  app.use('/api/daily-pass-plans', dailyPassRoutes);
  app.use('/api/promotions', sanitizeTeammateErrors, promotionRoutes);
  app.use('/api/payments', sanitizeTeammateErrors, paymentRoutes);
  app.use('/api/subscriptions', sanitizeTeammateErrors, subscriptionRoutes);
  app.use('/api/daily-passes', sanitizeTeammateErrors, dailyPassTransactionRoutes);
  app.use('/api/receipts', sanitizeTeammateErrors, receiptRoutes);
  app.use('/api/gym-attendance', gymAttendanceRoutes);
  app.use('/api/staff-attendance', staffAttendanceRoutes);
  app.use('/api/class-schedules', classScheduleRoutes);
  app.use('/api/class-bookings', classBookingRoutes);
  app.use('/api/class-attendance', classAttendanceRoutes);
  app.use('/api/history-analytics', historyAnalyticsRoutes);
  app.use('/api/equipment', equipmentRoutes);
  app.use('/api/expense-categories', expenseCategoryRoutes);
  app.use('/api/expenses', expenseRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api', notFound);
  app.use(errorHandler);

  return app;
}

const app = createApp();
module.exports = app;
module.exports.createApp = createApp;
