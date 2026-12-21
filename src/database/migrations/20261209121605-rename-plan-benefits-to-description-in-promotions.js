'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('promotions');

    if (!columns.description) {
      if (columns.plan_benefits) {
        await queryInterface.renameColumn(
          'promotions',
          'plan_benefits',
          'description'
        );
      } else {
        await queryInterface.addColumn('promotions', 'description', {
          type: Sequelize.JSON,
          allowNull: true,
        });
      }
    }
  },

  async down() {
    throw new Error('Automatic rollback is unsafe for this reconciliation.');
  },
};