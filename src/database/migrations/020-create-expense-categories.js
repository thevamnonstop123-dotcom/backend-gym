'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'expense_categories',
      {
        category_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true
        },
        name: {
          type: Sequelize.STRING(80),
          allowNull: false
        },
        status: {
          type: Sequelize.ENUM('Active', 'Inactive'),
          allowNull: false,
          defaultValue: 'Active'
        }
      },
      { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_general_ci' }
    );

    await queryInterface.addConstraint('expense_categories', {
      fields: ['name'],
      type: 'unique',
      name: 'expense_categories_name_unique'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('expense_categories');
  }
};
