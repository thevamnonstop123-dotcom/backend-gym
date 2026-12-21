
'use strict';

const { Sequelize } = require('sequelize');
const { getDatabaseEnvironment } = require('./env');
const configurations = require('./config');

const database = configurations[getDatabaseEnvironment()];

const sequelize = new Sequelize(
  database.database,
  database.username,
  database.password,
  {
    host: database.host,
    port: database.port,
    dialect: database.dialect,
    logging: database.logging,
    dialectOptions: database.dialectOptions,

    // Yangon timezone (UTC+06:30)
    timezone: '+06:30'
  }
);

module.exports = sequelize;
