'use strict';

const app = require('./app');
const env = require('./config/env');

env.validateStartupConfiguration();

app.listen(env.port, () => {
  console.log(`OTM Gym backend listening on port ${env.port}....`);
});
