'use strict';

module.exports = (sequelize, DataTypes) => {
  const NotificationRecipient = sequelize.define(
    'NotificationRecipient',
    {
      notification_recipient_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      notification_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      recipient_user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('unread', 'read'),
        allowNull: false,
        defaultValue: 'unread',
      },
      read_at: {
        type: DataTypes.DATE(3),
        allowNull: true,
      },
    },
    {
      tableName: 'notification_recipients',
      timestamps: false,
    }
  );

  NotificationRecipient.associate = (models) => {
    NotificationRecipient.belongsTo(models.Notification, {
      foreignKey: 'notification_id',
      as: 'notification',
    });
    NotificationRecipient.belongsTo(models.User, {
      foreignKey: 'recipient_user_id',
      as: 'recipientUser',
    });
  };

  return NotificationRecipient;
};