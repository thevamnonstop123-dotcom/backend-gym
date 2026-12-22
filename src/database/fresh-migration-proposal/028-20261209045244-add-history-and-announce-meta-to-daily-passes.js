'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('daily_passes', 'announced_at', {
      type: Sequelize.DATE,
      allowNull: true,
      after: 'announced',
    });

    await queryInterface.addColumn('daily_passes', 'effective_from', {
      type: Sequelize.DATEONLY,
      allowNull: true,
      after: 'announced_at',
    });

    await queryInterface.addColumn('daily_passes', 'effective_to', {
      type: Sequelize.DATEONLY,
      allowNull: true,
      after: 'effective_from',
    });

    await queryInterface.addColumn('daily_passes', 'history', {
      type: Sequelize.JSON,
      allowNull: true,
      after: 'effective_to',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('daily_passes', 'history');
    await queryInterface.removeColumn('daily_passes', 'effective_to');
    await queryInterface.removeColumn('daily_passes', 'effective_from');
    await queryInterface.removeColumn('daily_passes', 'announced_at');
  },
};