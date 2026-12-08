'use strict';

module.exports = function initializeNotification(sequelize, DataTypes) {
  return sequelize.define(
    'Notification',
    {
      notificationId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'notification_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      category: {
        type: DataTypes.ENUM('stripe', 'announcement', 'report', 'class_timetable'),
        allowNull: false
      },
      sourceModule: {
        type: DataTypes.STRING(50),
        field: 'source_module',
        allowNull: false
      },
      targetRole: {
        type: DataTypes.STRING(40),
        field: 'target_role',
        allowNull: false
      },
      createdByUserId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'created_by_user_id',
        allowNull: true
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
      reportId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'report_id',
        allowNull: true
      },
      relatedClassId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'related_class_id',
        allowNull: true
      },
      type: {
        type: DataTypes.STRING(60),
        allowNull: false
      },
      title: {
        type: DataTypes.STRING(150),
        allowNull: false
      },
      message: {
        type: DataTypes.TEXT,
        allowNull: false
      },
      status: {
        type: DataTypes.ENUM('unread', 'read'),
        allowNull: false,
        defaultValue: 'unread'
      },
      createdAt: {
        type: DataTypes.DATE,
        field: 'created_at',
        allowNull: true
      }
    },
    {
      tableName: 'notifications',
      timestamps: false
    }
  );
};