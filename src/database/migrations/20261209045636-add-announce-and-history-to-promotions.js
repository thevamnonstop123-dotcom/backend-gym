'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('promotions', 'announced', {
      type: Sequelize.TINYINT(1),
      allowNull: false,
      defaultValue: 0,
      after: 'plan_benefits',
    });

    await queryInterface.addColumn('promotions', 'announced_at', {
      type: Sequelize.DATE,
      allowNull: true,
      after: 'announced',
    });

    await queryInterface.addColumn('promotions', 'history', {
      type: Sequelize.JSON,
      allowNull: true,
      after: 'announced_at',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('promotions', 'history');
    await queryInterface.removeColumn('promotions', 'announced_at');
    await queryInterface.removeColumn('promotions', 'announced');
  },
};