'use strict';

const TARGET_TABLES = ['membership_plans', 'daily_passes', 'payments'];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      for (const tableName of TARGET_TABLES) {
        const tableDefinition = await queryInterface.describeTable(tableName, {
          transaction,
        });
        if (Object.prototype.hasOwnProperty.call(tableDefinition, 'currency')) {
          await queryInterface.removeColumn(tableName, 'currency', {
            transaction,
          });
        }
      }
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      for (const tableName of TARGET_TABLES) {
        const tableDefinition = await queryInterface.describeTable(tableName, {
          transaction,
        });
        if (!Object.prototype.hasOwnProperty.call(tableDefinition, 'currency')) {
          await queryInterface.addColumn(
            tableName,
            'currency',
            {
              type: Sequelize.STRING(10),
              allowNull: false,
              defaultValue: 'MMK',
            },
            { transaction }
          );
        }
      }
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },
};