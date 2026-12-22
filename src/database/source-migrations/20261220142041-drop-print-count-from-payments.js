'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableDesc = await queryInterface.describeTable('payments');
    if (tableDesc.print_count) {
      await queryInterface.removeColumn('payments', 'print_count');
    }
  },

  async down(queryInterface, Sequelize) {
    const tableDesc = await queryInterface.describeTable('payments');
    if (!tableDesc.print_count) {
      await queryInterface.addColumn('payments', 'print_count', {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      });
    }
  },
};