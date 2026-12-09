'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('membership_plans', 'announced_at', {
      type: Sequelize.DATE,
      allowNull: true,
      after: 'announced',
    });

    await queryInterface.addColumn('membership_plans', 'effective_from', {
      type: Sequelize.DATEONLY,
      allowNull: true,
      after: 'announced_at',
    });

    await queryInterface.addColumn('membership_plans', 'effective_to', {
      type: Sequelize.DATEONLY,
      allowNull: true,
      after: 'effective_from',
    });

    await queryInterface.addColumn('membership_plans', 'history', {
      type: Sequelize.JSON,
      allowNull: true,
      after: 'effective_to',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('membership_plans', 'history');
    await queryInterface.removeColumn('membership_plans', 'effective_to');
    await queryInterface.removeColumn('membership_plans', 'effective_from');
    await queryInterface.removeColumn('membership_plans', 'announced_at');
  },
};