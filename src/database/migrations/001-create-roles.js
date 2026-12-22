'use strict';

const { assertDatabaseCollation } = require('../assert-database-collation');

module.exports = {
  async up(queryInterface, Sequelize) {
    const internalTables = new Set(['SequelizeMeta', 'SequelizeData']);
    const existingTables = await queryInterface.showAllTables();
    const unexpectedTables = existingTables
      .map((table) => (typeof table === 'string' ? table : Object.values(table)[0]))
      .filter((tableName) => !internalTables.has(tableName));

    if (unexpectedTables.length > 0) {
      throw new Error(
        'The consolidated migration baseline requires an empty fresh database; existing application tables were detected.'
      );
    }

    await assertDatabaseCollation(queryInterface.sequelize);

    await queryInterface.createTable(
      'roles',
      {
        role_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true
        },
        name: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true
        }
      },
      {
        engine: 'InnoDB',
        charset: 'utf8mb4',
        collate: 'utf8mb4_general_ci'
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('roles');
  }
};
