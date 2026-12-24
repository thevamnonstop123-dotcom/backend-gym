'use strict';
module.exports = (sequelize, DataTypes) => sequelize.define('AnnouncementAcknowledgement', {
  acknowledgementId: { type: DataTypes.BIGINT.UNSIGNED, field: 'acknowledgement_id', primaryKey: true, autoIncrement: true },
  announcementId: { type: DataTypes.BIGINT.UNSIGNED, field: 'announcement_id', allowNull: false },
  userId: { type: DataTypes.INTEGER.UNSIGNED, field: 'user_id', allowNull: false },
  roleSnapshot: { type: DataTypes.STRING(40), field: 'role_snapshot', allowNull: false },
  seenAt: { type: DataTypes.DATE(3), field: 'seen_at' }, acknowledgedAt: { type: DataTypes.DATE(3), field: 'acknowledged_at' },
  ackNote: { type: DataTypes.STRING(500), field: 'ack_note' }, createdAt: { type: DataTypes.DATE(3), field: 'created_at' }, updatedAt: { type: DataTypes.DATE(3), field: 'updated_at' }
}, { tableName: 'announcement_acknowledgements', timestamps: false });
