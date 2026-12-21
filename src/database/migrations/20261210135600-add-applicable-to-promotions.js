'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('promotions', 'applicable_to', {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'membership', // 'membership' | 'daily_pass' | 'both'
      after: 'code',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('promotions', 'applicable_to');
  },
};