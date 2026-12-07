'use strict';

const { QueryTypes } = require('sequelize');
const { getDatabaseConfig, getDatabaseEnvironment } = require('../config/env');

const REQUIRED_STAFF_COLUMNS = ['salary_type', 'base_salary', 'image'];
const REQUIRED_STAFF_INDEXES = ['staff_phone_unique', 'staff_contact_email_unique'];
const APPLICATION_TABLES = ['auth_sessions', 'roles', 'staff', 'users'];
const APPLICATION_COLLATION = 'utf8mb4_general_ci';
const TOKEN_COLUMNS = ['token_family', 'token_hash'];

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

async function checkCollationSchema(sequelize, database) {
  try {
    const [schemas, tables, tokenColumns] = await Promise.all([
      sequelize.query(
        `SELECT DEFAULT_CHARACTER_SET_NAME AS charset, DEFAULT_COLLATION_NAME AS collation
         FROM INFORMATION_SCHEMA.SCHEMATA
         WHERE SCHEMA_NAME = :database`,
        { replacements: { database }, type: QueryTypes.SELECT }
      ),
      sequelize.query(
        `SELECT TABLE_NAME AS name, TABLE_COLLATION AS collation
         FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = :database AND TABLE_NAME IN (:tables)`,
        { replacements: { database, tables: APPLICATION_TABLES }, type: QueryTypes.SELECT }
      ),
      sequelize.query(
        `SELECT COLUMN_NAME AS name, CHARACTER_SET_NAME AS charset, COLLATION_NAME AS collation
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = :database AND TABLE_NAME = 'auth_sessions'
           AND COLUMN_NAME IN (:columns)`,
        { replacements: { database, columns: TOKEN_COLUMNS }, type: QueryTypes.SELECT }
      )
    ]);

    const schema = schemas[0];
    const tableByName = new Map(tables.map((table) => [table.name, table]));
    const tokenByName = new Map(tokenColumns.map((column) => [column.name, column]));
    const differences = [];

    if (!schema) {
      differences.push('database metadata is unavailable');
    } else if (schema.charset !== 'utf8mb4' || schema.collation !== APPLICATION_COLLATION) {
      differences.push(`database uses ${schema.charset}/${schema.collation}`);
    }

    for (const name of APPLICATION_TABLES) {
      const table = tableByName.get(name);
      if (!table) {
        differences.push(`table ${name} is missing`);
      } else if (table.collation !== APPLICATION_COLLATION) {
        differences.push(`table ${name} uses ${table.collation}`);
      }
    }

    for (const name of TOKEN_COLUMNS) {
      const column = tokenByName.get(name);
      if (!column) {
        differences.push(`token column ${name} is missing`);
      } else if (column.charset !== 'ascii' || column.collation !== 'ascii_bin') {
        differences.push(`token column ${name} uses ${column.charset}/${column.collation}`);
      }
    }

    if (differences.length === 0) {
      console.log('Collation: database and application tables use utf8mb4/utf8mb4_general_ci; token columns use ascii/ascii_bin.');
    } else {
      console.log(`Collation compatibility: ${differences.join('; ')}.`);
    }
  } catch (_error) {
    console.log('Collation check unavailable. Verify the local database configuration and try again.');
  }
}

async function checkDatabaseConnection() {
  let sequelize;

  try {
    sequelize = require('../config/database');
    await sequelize.authenticate();
    console.log('Database connection verified.');
    await checkStaffSchema(sequelize, getDatabaseConfig(getDatabaseEnvironment()).database);
    await checkCollationSchema(sequelize, getDatabaseConfig(getDatabaseEnvironment()).database);
  } catch (error) {
    console.error('Database connection failed. Verify the local database configuration and try again.');
    process.exitCode = 1;
  } finally {
    if (sequelize) {
      await sequelize.close();
    }
  }
}

if (require.main === module) {
  checkDatabaseConnection();
}

module.exports = { checkCollationSchema, checkStaffSchema };
