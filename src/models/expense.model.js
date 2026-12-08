"use strict";
module.exports = (s, D) =>
  s.define(
    "Expense",
    {
      expenseId: {
        type: D.BIGINT.UNSIGNED,
        field: "expense_id",
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      categoryId: {
        type: D.BIGINT.UNSIGNED,
        field: "category_id",
        allowNull: false,
      },
      recordedBy: {
        type: D.INTEGER.UNSIGNED,
        field: "recorded_by",
        allowNull: false,
      },
      expenseDate: {
        type: D.DATEONLY,
        field: "expense_date",
        allowNull: false,
      },
      amount: { type: D.DECIMAL(12, 2), allowNull: false },
      description: { type: D.STRING(255), allowNull: false },
      createdAt: {
        type: D.DATE,
        field: "created_at",
        allowNull: false,
        defaultValue: s.literal("CURRENT_TIMESTAMP"),
      },
      updatedAt: {
        type: D.DATE,
        field: "updated_at",
        allowNull: false,
        defaultValue: s.literal("CURRENT_TIMESTAMP"),
      },
    },
    { tableName: "expenses", timestamps: false },
  );
