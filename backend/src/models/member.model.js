'use strict';

module.exports = function initializeMember(sequelize, DataTypes) {
  return sequelize.define(
    'Member',
    {
      memberId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'member_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      memberCode: {
        type: DataTypes.STRING(30),
        field: 'member_code',
        allowNull: false,
        unique: true
      },
      fullName: {
        type: DataTypes.STRING(120),
        field: 'full_name',
        allowNull: false
      },
      image: {
        type: DataTypes.STRING(255),
        allowNull: true
      },
      email: {
        type: DataTypes.STRING(150),
        allowNull: true,
        unique: true
      },
      phone: {
        type: DataTypes.STRING(30),
        allowNull: false
      },
      stripeCustomerId: {
        type: DataTypes.STRING(100),
        field: 'stripe_customer_id',
        allowNull: true,
        unique: true
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'blocked'),
        allowNull: false,
        defaultValue: 'active'
      },
      createdAt: {
        type: DataTypes.DATE,
        field: 'created_at',
        allowNull: true
      },
      updatedAt: {
        type: DataTypes.DATE,
        field: 'updated_at',
        allowNull: true
      }
    },
    {
      tableName: 'members',
      timestamps: false
    }
  );
};