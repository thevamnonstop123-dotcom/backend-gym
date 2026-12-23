'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('PaymentVerificationLog', {
  log_id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
  payment_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  action: { type: DataTypes.ENUM('verify', 'reject', 'flag', 'bulk_verify', 'recheck_on_settle'), allowNull: false },
  from_status: { type: DataTypes.ENUM('pending', 'verified', 'rejected', 'flagged'), allowNull: true },
  to_status: { type: DataTypes.ENUM('pending', 'verified', 'rejected', 'flagged'), allowNull: false },
  note: { type: DataTypes.TEXT, allowNull: true },
  actor_user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  actor_name: { type: DataTypes.STRING(150), allowNull: true },
  actor_role: { type: DataTypes.STRING(40), allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('CURRENT_TIMESTAMP') },
}, { tableName: 'payment_verification_logs', timestamps: false });
