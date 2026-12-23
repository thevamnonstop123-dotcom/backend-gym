'use strict';

const app = require('./app');
const env = require('./config/env');
const { sequelize } = require('./models');
const { createScheduler } = require('./services/notification-scheduler.service');

env.validateStartupConfiguration();
const scheduler = createScheduler();
const server = app.listen(env.port, () => {
  console.log(`OTM Gym backend listening on port ${env.port}....`);
  scheduler.start();
});
let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  const closed = new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  try {
    await Promise.all([scheduler.stop(), closed]);
    await sequelize.close();
  } catch {
    console.error('Backend shutdown failed.');
    process.exitCode = 1;
  }
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
