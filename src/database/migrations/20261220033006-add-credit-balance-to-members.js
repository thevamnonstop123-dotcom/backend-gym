'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      const tableDefinition = await queryInterface.describeTable('members', {
        transaction,
      });
      if (!Object.prototype.hasOwnProperty.call(tableDefinition, 'credit_balance')) {
        await queryInterface.addColumn(
          'members',
          'credit_balance',
          {
            type: Sequelize.DECIMAL(12, 2),
            allowNull: false,
            defaultValue: 0.0,
          },
          { transaction }
        );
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
      const tableDefinition = await queryInterface.describeTable('members', {
        transaction,
      });
      if (Object.prototype.hasOwnProperty.call(tableDefinition, 'credit_balance')) {
        await queryInterface.removeColumn('members', 'credit_balance', {
          transaction,
        });
      }
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },
};