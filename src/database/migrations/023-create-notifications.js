'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'notifications',
      {
        notification_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true
        },
        category: {
          type: Sequelize.ENUM('stripe', 'announcement', 'report', 'class_timetable'),
          allowNull: false
        },
        source_module: {
          type: Sequelize.STRING(50),
          allowNull: false
        },
        target_role: {
          type: Sequelize.STRING(40),
          allowNull: false
        },
        created_by_user_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true
        },
        member_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true
        },
        subscription_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true
        },
        report_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true
        },
        related_class_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true
        },
        type: {
          type: Sequelize.STRING(60),
          allowNull: false
        },
        title: {
          type: Sequelize.STRING(150),
          allowNull: false
        },
        message: {
          type: Sequelize.TEXT,
          allowNull: false
        },
        status: {
          type: Sequelize.ENUM('unread', 'read'),
          allowNull: false,
          defaultValue: 'unread'
        },
        created_at: {
          type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP'
        }
      },
      { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_general_ci' }
    );

    for (const [field, table, target, name] of [
      ['created_by_user_id', 'users', 'user_id', 'notifications_created_by_user_id_foreign_key'],
      ['member_id', 'members', 'member_id', 'notifications_member_id_foreign_key'],
      ['subscription_id', 'subscriptions', 'subscription_id', 'notifications_subscription_id_foreign_key'],
      ['report_id', 'staff_reports', 'report_id', 'notifications_report_id_foreign_key'],
      ['related_class_id', 'gym_classes', 'class_id', 'notifications_related_class_id_foreign_key']
    ]) {
      await queryInterface.addConstraint('notifications', {
        fields: [field],
        type: 'foreign key',
        name,
        references: { table, field: target },
        onDelete: 'RESTRICT',
        onUpdate: 'RESTRICT'
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable('notifications');
  }
};
