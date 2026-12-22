'use strict';

// Preserve existing currency values; apply the approved default only to future writes.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('payments', 'currency', {
      type: Sequelize.STRING(10), allowNull: false, defaultValue: 'MMK',
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('payments', 'currency', {
      type: Sequelize.STRING(10), allowNull: false,
    });
  },
};
