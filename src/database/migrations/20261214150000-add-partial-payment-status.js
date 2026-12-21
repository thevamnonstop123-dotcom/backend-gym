'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('payments', 'status', {
      type: Sequelize.ENUM('pending', 'partial', 'paid', 'failed', 'refunded'),
      allowNull: false,
      defaultValue: 'pending',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('payments', 'status', {
      type: Sequelize.ENUM('pending', 'paid', 'failed', 'refunded'),
      allowNull: false,
      defaultValue: 'pending',
    });
  },
};
