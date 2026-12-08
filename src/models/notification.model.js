'use strict';

module.exports = (sequelize, DataTypes) => {
  const Notification = sequelize.define(
    'Notification',
    {
      notification_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      category: {
        type: DataTypes.ENUM('stripe', 'announcement', 'report', 'class_timetable'),
        allowNull: false,
      },
      source_module: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      target_role: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      created_by_user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      subscription_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      report_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      related_class_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      type: {
        type: DataTypes.STRING(60),
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
      message: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('unread', 'read'),
        allowNull: false,
        defaultValue: 'unread',
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'notifications',
      timestamps: false,
    }
  );

  Notification.associate = (models) => {
    Notification.belongsTo(models.User, { foreignKey: 'created_by_user_id', as: 'creator' });
    Notification.belongsTo(models.Member, { foreignKey: 'member_id', as: 'member' });
    Notification.belongsTo(models.Subscription, { foreignKey: 'subscription_id', as: 'subscription' });
    Notification.belongsTo(models.StaffReport, { foreignKey: 'report_id', as: 'report' });
    Notification.belongsTo(models.GymClass, { foreignKey: 'related_class_id', as: 'relatedClass' });
    Notification.hasMany(models.NotificationRecipient, { foreignKey: 'notification_id', as: 'recipients' });
  };

  return Notification;
};