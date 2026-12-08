'use strict';

module.exports = function initializeExpenseCategory(sequelize, DataTypes) {
  return sequelize.define(
    'ExpenseCategory',
    {
      categoryId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'category_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      name: {
        type: DataTypes.STRING(80),
        allowNull: false,
        unique: true
      },
      status: {
        type: DataTypes.ENUM('Active', 'Inactive'),
        allowNull: false,
        defaultValue: 'Active'
      }
    },
    {
      tableName: 'expense_categories',
      timestamps: false
    }
  );
};