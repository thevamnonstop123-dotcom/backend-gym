'use strict';

async function assertDatabaseCollation(sequelize) {
  const [database] = await sequelize.query(
    'SELECT DEFAULT_CHARACTER_SET_NAME AS charset, DEFAULT_COLLATION_NAME AS collation FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = DATABASE()',
    { type: 'SELECT' }
  );
  if (!database || database.charset !== 'utf8mb4' || database.collation !== 'utf8mb4_general_ci') {
    throw new Error('The consolidated migration baseline requires database default utf8mb4 / utf8mb4_general_ci.');
  }
}

module.exports = { assertDatabaseCollation };
