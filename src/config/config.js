'use strict';

const { getDatabaseConfig } = require('./env');

function getCliConfig(environment) {
  return {
    ...getDatabaseConfig(environment),
    seederStorage: 'sequelize',
    seederStorageTableName: 'SequelizeData'
  };
}

module.exports = {
  get development() {
    return getCliConfig('development');
  },
  get test() {
    return getCliConfig('test');
  },
  get production() {
    return getCliConfig('production');
  }
};
