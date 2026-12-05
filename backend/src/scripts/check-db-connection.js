'use strict';

const { QueryTypes } = require('sequelize');
const { getDatabaseConfig, getDatabaseEnvironment } = require('../config/env');

const REQUIRED_STAFF_COLUMNS = ['salary_type', 'base_salary', 'image'];
const REQUIRED_STAFF_INDEXES = ['staff_phone_unique', 'staff_contact_email_unique'];

async function checkStaffSchema(sequelize, database) {
  try {
    const staffTables = await sequelize.query(
      `SELECT TABLE_NAME AS name FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = :database AND TABLE_NAME = 'staff'`,
      { replacements: { database }, type: QueryTypes.SELECT }
    );

    if (staffTables.length === 0) {
      console.log('Staff schema: staff table not present; apply migrations for a fresh installation.');
      return;
    }

    const [columns, indexes] = await Promise.all([
      sequelize.query(
        `SELECT COLUMN_NAME AS name FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = :database AND TABLE_NAME = 'staff'`,
        { replacements: { database }, type: QueryTypes.SELECT }
      ),
      sequelize.query(
        `SELECT INDEX_NAME AS name FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = :database AND TABLE_NAME = 'staff'`,
        { replacements: { database }, type: QueryTypes.SELECT }
      )
    ]);

    const columnNames = new Set(columns.map((column) => column.name));
    const indexNames = new Set(indexes.map((index) => index.name));
    const missing = [
      ...REQUIRED_STAFF_COLUMNS.filter((name) => !columnNames.has(name)).map((name) => `column ${name}`),
      ...REQUIRED_STAFF_INDEXES.filter((name) => !indexNames.has(name)).map((name) => `index ${name}`)
    ];

    if (missing.length === 0) {
      console.log('Staff schema: compensation, image, and contact-uniqueness objects are present.');
    } else {
      console.log(`Staff schema compatibility: missing ${missing.join(', ')}. Existing installations require a coordinated rebuild.`);
    }
  } catch (error) {
    console.log('Staff schema check unavailable. Verify the local database configuration and try again.');
  }
}

async function checkDatabaseConnection() {
  let sequelize;

  try {
    sequelize = require('../config/database');
    await sequelize.authenticate();
    console.log('Database connection verified.');
    await checkStaffSchema(sequelize, getDatabaseConfig(getDatabaseEnvironment()).database);
  } catch (error) {
    console.error('Database connection failed. Verify the local database configuration and try again.');
    process.exitCode = 1;
  } finally {
    if (sequelize) {
      await sequelize.close();
    }
  }
}

checkDatabaseConnection();
