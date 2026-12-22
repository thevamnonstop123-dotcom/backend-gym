'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('notifications', {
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
        allowNull: true,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      member_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'members', key: 'member_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      subscription_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'subscriptions', key: 'subscription_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      report_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'staff_reports', key: 'report_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      related_class_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        references: { model: 'gym_classes', key: 'class_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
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
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });

    await queryInterface.addIndex('notifications', ['category'], {
      name: 'idx_notifications_category'
    });
    await queryInterface.addIndex('notifications', ['target_role'], {
      name: 'idx_notifications_target_role'
    });
    await queryInterface.addIndex('notifications', ['status'], {
      name: 'idx_notifications_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('notifications');
  }
};