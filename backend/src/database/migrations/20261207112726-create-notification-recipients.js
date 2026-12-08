'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('notification_recipients', {
      notification_recipient_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      notification_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'notifications', key: 'notification_id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      recipient_user_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      status: {
        type: Sequelize.ENUM('unread', 'read'),
        allowNull: false,
        defaultValue: 'unread'
      },
      read_at: {
        type: Sequelize.DATE(3),
        allowNull: true
      }
    });

    await queryInterface.addIndex('notification_recipients', ['notification_id', 'recipient_user_id'], {
      unique: true,
      name: 'uq_noti_recipients_noti_user'
    });
    await queryInterface.addIndex('notification_recipients', ['recipient_user_id', 'status'], {
      name: 'idx_noti_recipients_user_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('notification_recipients');
  }
};