"use strict";
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    "ExpenseCategory",
    {
      categoryId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: "category_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      name: {
        type: DataTypes.STRING(80),
        allowNull: false,
        unique: "expense_categories_name_unique",
      },
      status: {
        type: DataTypes.ENUM("Active", "Inactive"),
        allowNull: false,
        defaultValue: "Active",
      },
    },
    { tableName: "expense_categories", timestamps: false },
  );
