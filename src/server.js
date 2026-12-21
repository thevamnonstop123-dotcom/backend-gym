'use strict';

const app = require('./app');
const env = require('./config/env');
const { expireDailyPassGuests } = require('./services/guest-status.service');

env.validateStartupConfiguration();

async function expireGuestAccessAndSchedule() {
  try {
    await expireDailyPassGuests();
  } catch (err) {
    console.error('[guest-status-expiry] Failed to expire guest access:', err);
  }

  const nextRun = new Date();
  nextRun.setHours(24, 0, 0, 0);
  const timer = setTimeout(
    expireGuestAccessAndSchedule,
    Math.max(1000, nextRun.getTime() - Date.now())
  );
  timer.unref();
}

expireGuestAccessAndSchedule();

app.listen(env.port, () => {
  console.log(`OTM Gym backend listening on port ${env.port}....`);
});
