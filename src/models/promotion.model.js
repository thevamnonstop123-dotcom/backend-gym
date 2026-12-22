'use strict';

module.exports = (sequelize, DataTypes) => {
  const Promotion = sequelize.define(
    'Promotion',
    {
      promotion_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      code: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
      },
      title: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      description: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      // Retained legacy field from the approved schema; it is not backfilled.
      plan_benefits: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      benefit_type: {
        type: DataTypes.STRING(30),
        // NULL is retained only for rows created before the additive benefit
        // migration. New promotions are required to provide a benefit in the
        // request validator.
        allowNull: true,
      },
      discount_percent: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: true,
      },
      discount_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      bonus_days: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      start_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      end_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      max_uses: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      used_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'expired'),
        allowNull: false,
        defaultValue: 'inactive',
      },
      announced: {
        type: DataTypes.TINYINT(1),
        allowNull: false,
        defaultValue: 0,
      },
      announced_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      history: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: 'promotions',
      timestamps: false,
    }
  );

  return Promotion;
};
