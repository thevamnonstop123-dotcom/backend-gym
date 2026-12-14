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

// Plan & Analytics routes , Promotion routes
const membershipPlanRoutes = require('./routes/membershipPlan.routes');
const dailyPassPlanRoutes = require('./routes/dailyPassPlan.routes');

// const historyAnalyticsRoutes = require('./routes/historyAnalytics.routes');
const promotionRoutes = require('./routes/promotion.routes');

// Payment routes
const paymentRoutes = require('./routes/payment.routes');

// Member routes
const memberRoutes = require('./routes/member.routes');
const memberLifecycleRoutes = require('./routes/memberLifecycle.routes');

// Subscription routes
const subscriptionRoutes = require('./routes/subscription.routes');

// Daily pass & receipt routes
const dailyPassRoutes = require('./routes/dailyPass.routes');
const receiptRoutes = require('./routes/receipt.routes');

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
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  app.use('/api/auth', authRouter);
  app.use('/api/health', healthRoutes);
  app.use('/api/roles', roleRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/users', userRoutes);

  app.use('/api/plans', membershipPlanRoutes);
  app.use('/api/membership-plans', membershipPlanRoutes);
  app.use('/api/daily-pass-plans', dailyPassPlanRoutes);
  // app.use('/api/history-analytics', historyAnalyticsRoutes);
  app.use('/api/promotions', promotionRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/members', memberLifecycleRoutes);
  app.use('/api/members', memberRoutes);
  app.use('/api/subscriptions', subscriptionRoutes);
  app.use('/api/daily-passes', dailyPassRoutes);
  app.use('/api/receipts', receiptRoutes);



  app.use('/api', notFound);
  app.use(errorHandler);

  return app;
}

const app = createApp();
module.exports = app;
module.exports.createApp = createApp;