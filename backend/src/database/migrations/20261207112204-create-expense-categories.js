'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('expense_categories', {
      category_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      name: {
        type: Sequelize.STRING(80),
        allowNull: false,
        unique: true
      },
      status: {
        type: Sequelize.ENUM('Active', 'Inactive'),
        allowNull: false,
        defaultValue: 'Active'
      }
    });

    await queryInterface.addIndex('expense_categories', ['status'], {
      name: 'idx_expense_categories_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('expense_categories');
  }
};