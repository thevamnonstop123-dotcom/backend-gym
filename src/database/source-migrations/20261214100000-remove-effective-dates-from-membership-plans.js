'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('membership_plans');

    if (table.effective_from) {
      await queryInterface.removeColumn('membership_plans', 'effective_from');
    }
    if (table.effective_to) {
      await queryInterface.removeColumn('membership_plans', 'effective_to');
    }
  },

  async down(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('membership_plans');

    if (!table.effective_from) {
      await queryInterface.addColumn('membership_plans', 'effective_from', {
        type: Sequelize.DATEONLY,
        allowNull: true,
      });
    }
    if (!table.effective_to) {
      await queryInterface.addColumn('membership_plans', 'effective_to', {
        type: Sequelize.DATEONLY,
        allowNull: true,
      });
    }
  },
};
