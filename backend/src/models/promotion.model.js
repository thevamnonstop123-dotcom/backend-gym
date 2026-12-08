'use strict';

module.exports = function initializePayment(sequelize, DataTypes) {
  return sequelize.define(
    'Payment',
    {
      paymentId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'payment_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      receiptNo: {
        type: DataTypes.STRING(50),
        field: 'receipt_no',
        allowNull: false,
        unique: true
      },
      paymentType: {
        type: DataTypes.ENUM('membership', 'registration', 'daily'),
        field: 'payment_type',
        allowNull: false
      },
      memberId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'member_id',
        allowNull: true
      },
      subscriptionId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'subscription_id',
        allowNull: true
      },
      dailyPassId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'daily_pass_id',
        allowNull: true
      },
      paymentMethod: {
        type: DataTypes.STRING(40),
        field: 'payment_method',
        allowNull: false
      },
      amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'MMK'
      },
      referenceId: {
        type: DataTypes.STRING(120),
        field: 'reference_id',
        allowNull: true
      },
      receiptPrinted: {
        type: DataTypes.TINYINT(1),
        field: 'receipt_printed',
        allowNull: false,
        defaultValue: 0
      },
      printCount: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'print_count',
        allowNull: false,
        defaultValue: 0
      },
      paidAt: {
        type: DataTypes.DATE,
        field: 'paid_at',
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM('pending', 'paid', 'failed', 'refunded'),
        allowNull: false,
        defaultValue: 'pending'
      },
      createdAt: {
        type: DataTypes.DATE,
        field: 'created_at',
        allowNull: true
      }
    },
    {
      tableName: 'payments',
      timestamps: false
    }
  );
};