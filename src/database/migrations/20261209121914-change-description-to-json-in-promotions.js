'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('promotions', 'description', {
      type: Sequelize.JSON,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('promotions', 'description', {
      type: Sequelize.TEXT,
      allowNull: true,
    });
  },
};