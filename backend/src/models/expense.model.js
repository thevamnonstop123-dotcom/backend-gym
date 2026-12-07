'use strict';

module.exports = function initializeExpense(sequelize, DataTypes) {
  return sequelize.define(
    'Expense',
    {
      expenseId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'expense_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      categoryId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'category_id',
        allowNull: false
      },
      recordedBy: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'recorded_by',
        allowNull: false
      },
      expenseDate: {
        type: DataTypes.DATEONLY,
        field: 'expense_date',
        allowNull: false
      },
      amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
      },
      description: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      createdAt: {
        type: DataTypes.DATE,
        field: 'created_at',
        allowNull: false
      },
      updatedAt: {
        type: DataTypes.DATE,
        field: 'updated_at',
        allowNull: false
      }
    },
    {
      tableName: 'expenses',
      timestamps: false
    }
  );
};