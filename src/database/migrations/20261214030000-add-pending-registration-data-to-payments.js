'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('payments');
    if (!table.pending_registration_data) {
      await queryInterface.addColumn('payments', 'pending_registration_data', {
        type: Sequelize.JSON,
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable('payments');
    if (table.pending_registration_data) {
      await queryInterface.removeColumn('payments', 'pending_registration_data');
    }
  },
};
