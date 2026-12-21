
'use strict';

const express = require('express');
const cors = require('cors');

const { createCorsOptions } = require('./config/cors');

const {
  createSecurityHeaders,
  preventSensitiveCaching
} = require('./middleware/security-headers');

// Routes
const authRoutes = require('./routes/auth.routes');
const healthRoutes = require('./routes/health.routes');
const roleRoutes = require('./routes/role.routes');
const staffRoutes = require('./routes/staff.routes');
const userRoutes = require('./routes/user.routes');
const membershipPlanRoutes = require('./routes/membershipPlan.routes');
const dailyPassPlanRoutes = require('./routes/dailyPassPlan.routes');
const classScheduleRoutes = require('./routes/class-schedule.routes');
const classBookingRoutes = require('./routes/class-booking.routes');
const classAttendanceRoutes = require('./routes/class-attendance.routes');
const gymAttendanceRoutes = require('./routes/gym-attendance.routes');

// NEW: Member Routes
const memberRoutes = require('./routes/member.routes');

// Staff Attendance Routes
const staffAttendanceRoutes = require('./routes/staff-attendance.routes');

// Error handling
const notFound = require('./middleware/error/not-found');
const errorHandler = require('./middleware/error/error-handler');

function createApp({
  corsOptions = createCorsOptions(),
  authRouter = authRoutes,
  securityHeaders = createSecurityHeaders()
} = {}) {
  const app = express();

  // Basic security settings
  app.disable('x-powered-by');
  app.set('trust proxy', false);

  // Global middleware
  app.use(securityHeaders);
  app.use(cors(corsOptions));
  app.use(preventSensitiveCaching);
  app.use(express.json({ limit: '100kb' }));

  // API routes
  app.use('/api/auth', authRouter);
  app.use('/api/health', healthRoutes);
  app.use('/api/roles', roleRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/membership-plans', membershipPlanRoutes);
  app.use('/api/daily-pass-plans', dailyPassPlanRoutes);
  app.use('/api/class-schedules', classScheduleRoutes);
  app.use('/api/class-bookings', classBookingRoutes);
  app.use('/api/class-attendance', classAttendanceRoutes);
  app.use('/api/gym-attendance', gymAttendanceRoutes);

  // NEW: Member API
  app.use('/api/members', memberRoutes);

  // Staff Attendance API
  app.use('/api/staff-attendance', staffAttendanceRoutes);

  // 404 and global error handler
  app.use('/api', notFound);
  app.use(errorHandler);

  return app;
}

const app = createApp();

module.exports = app;
module.exports.createApp = createApp;
