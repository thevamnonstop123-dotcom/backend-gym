'use strict';

module.exports = function initializeNotificationRecipient(sequelize, DataTypes) {
  return sequelize.define(
    'NotificationRecipient',
    {
      notificationRecipientId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'notification_recipient_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      notificationId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'notification_id',
        allowNull: false
      },
      recipientUserId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'recipient_user_id',
        allowNull: false
      },
      status: {
        type: DataTypes.ENUM('unread', 'read'),
        allowNull: false,
        defaultValue: 'unread'
      },
      readAt: {
        type: DataTypes.DATE(3),
        field: 'read_at',
        allowNull: true
      }
    },
    {
      tableName: 'notification_recipients',
      timestamps: false
    }
  );
};