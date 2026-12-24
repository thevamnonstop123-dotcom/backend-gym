'use strict';
module.exports = (sequelize, DataTypes) => sequelize.define('StaffReportReply', {
  replyId: { type: DataTypes.BIGINT.UNSIGNED, field: 'reply_id', primaryKey: true, autoIncrement: true },
  reportId: { type: DataTypes.BIGINT.UNSIGNED, field: 'report_id', allowNull: false },
  senderId: { type: DataTypes.INTEGER.UNSIGNED, field: 'sender_id', allowNull: false },
  senderRole: { type: DataTypes.STRING(40), field: 'sender_role', allowNull: false },
  message: { type: DataTypes.TEXT, allowNull: false }, statusChangedTo: { type: DataTypes.STRING(30), field: 'status_changed_to' },
  createdAt: { type: DataTypes.DATE(3), field: 'created_at' }
}, { tableName: 'staff_report_replies', timestamps: false });
