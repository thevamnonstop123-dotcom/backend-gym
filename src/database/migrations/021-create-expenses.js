'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'expenses',
      {
        expense_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true
        },
        category_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false
        },
        recorded_by: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false
        },
        expense_date: {
          type: 'DATE',
          allowNull: false
        },
        amount: {
          type: Sequelize.DECIMAL(12, 2),
          allowNull: false
        },
        payment_method: {
          type: Sequelize.STRING(40),
          allowNull: true
        },
        reference_no: {
          type: Sequelize.STRING(100),
          allowNull: true
        },
        description: {
          type: Sequelize.STRING(255),
          allowNull: false
        },
        created_at: {
          type: 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP'
        },
        updated_at: {
          type: 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'
        }
      },
      { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_general_ci' }
    );

    await queryInterface.addConstraint('expenses', {
      fields: ['category_id'],
      type: 'foreign key',
      name: 'expenses_category_id_foreign_key',
      references: { table: 'expense_categories', field: 'category_id' },
      onDelete: 'RESTRICT',
      onUpdate: 'RESTRICT'
    });
    await queryInterface.addConstraint('expenses', {
      fields: ['recorded_by'],
      type: 'foreign key',
      name: 'expenses_recorded_by_foreign_key',
      references: { table: 'users', field: 'user_id' },
      onDelete: 'RESTRICT',
      onUpdate: 'RESTRICT'
    });
    await queryInterface.addConstraint('expenses', {
      fields: ['amount'],
      type: 'check',
      name: 'expenses_amount_positive_check',
      where: Sequelize.literal('`amount` > 0')
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('expenses');
  }
};
