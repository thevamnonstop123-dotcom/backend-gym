'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable('promotions');
    const requiredColumns = [
      ['plan_benefits', { type: Sequelize.JSON, allowNull: true }],
      ['announced_at', { type: Sequelize.DATE, allowNull: true }],
      ['history', { type: Sequelize.JSON, allowNull: true }],
    ];

    for (const [name, definition] of requiredColumns) {
      if (!columns[name]) {
        await queryInterface.addColumn('promotions', name, definition);
      }
    }
  },

  // The repair may find pre-existing columns, so removing them on rollback could delete data.
  async down() {},
};
