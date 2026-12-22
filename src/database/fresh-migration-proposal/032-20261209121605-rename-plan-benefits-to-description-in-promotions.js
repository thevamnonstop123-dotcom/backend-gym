'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.renameColumn('promotions', 'plan_benefits', 'description');
    await queryInterface.changeColumn('promotions', 'description', {
      type: Sequelize.TEXT,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('promotions', 'description', {
      type: Sequelize.JSON,
      allowNull: true,
    });
    await queryInterface.renameColumn('promotions', 'description', 'plan_benefits');
  },
};