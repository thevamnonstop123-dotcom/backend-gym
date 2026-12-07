'use strict';

module.exports = function initializePromotion(sequelize, DataTypes) {
  return sequelize.define(
    'Promotion',
    {
      promotionId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'promotion_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      code: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
      },
      title: {
        type: DataTypes.STRING(120),
        allowNull: false
      },
      startDate: {
        type: DataTypes.DATEONLY,
        field: 'start_date',
        allowNull: true
      },
      endDate: {
        type: DataTypes.DATEONLY,
        field: 'end_date',
        allowNull: true
      },
      maxUses: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'max_uses',
        allowNull: true
      },
      usedCount: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'used_count',
        allowNull: false,
        defaultValue: 0
      },
      planBenefits: {
        type: DataTypes.JSON,
        field: 'plan_benefits',
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'expired'),
        allowNull: false,
        defaultValue: 'active'
      },
      createdAt: {
        type: DataTypes.DATE,
        field: 'created_at',
        allowNull: true
      }
    },
    {
      tableName: 'promotions',
      timestamps: false
    }
  );
};