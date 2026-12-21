'use strict';

const { Sequelize } = require('sequelize');
const { getDatabaseEnvironment } = require('./env');
const configurations = require('./config');

const database = configurations[getDatabaseEnvironment()];

const sequelize = new Sequelize(database.database, database.username, database.password, {
  host: database.host,
  port: database.port,
  dialect: database.dialect,
  timezone: '+06:30',
  logging: database.logging,
  dialectOptions: database.dialectOptions
});

module.exports = sequelize;
