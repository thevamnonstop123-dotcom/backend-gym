'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('expenses', {
      expense_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      category_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'expense_categories', key: 'category_id' },
        onUpdate: 'RESTRICT',
        onDelete: 'RESTRICT'
      },
      recorded_by: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'RESTRICT',
        onDelete: 'RESTRICT'
      },
      expense_date: {
        type: Sequelize.DATEONLY,
        allowNull: false
      },
      amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false
      },
      description: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP')
      }
    });

    await queryInterface.addIndex('expenses', ['category_id'], { name: 'idx_expenses_category_id' });
    await queryInterface.addIndex('expenses', ['recorded_by'], { name: 'idx_expenses_recorded_by' });
    await queryInterface.addIndex('expenses', ['expense_date'], { name: 'idx_expenses_expense_date' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('expenses');
  }
};