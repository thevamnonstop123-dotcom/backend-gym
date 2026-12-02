'use strict';

async function checkDatabaseConnection() {
  let sequelize;

  try {
    sequelize = require('../config/database');
    await sequelize.authenticate();
    console.log('Database connection verified.');
  } catch (error) {
    console.error(`Database connection failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (sequelize) {
      await sequelize.close();
    }
  }
}

checkDatabaseConnection();
