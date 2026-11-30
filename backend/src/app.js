'use strict';

const express = require('express');
const healthRoutes = require('./routes/health.routes');
const notFound = require('./middleware/not-found');
const errorHandler = require('./middleware/error-handler');

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.use('/api/health', healthRoutes);
app.use('/api', notFound);
app.use(errorHandler);

module.exports = app;
