'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'notification_recipients',
      {
        notification_recipient_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          autoIncrement: true,
          primaryKey: true
        },
        notification_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false
        },
        recipient_user_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false
        },
        status: {
          type: Sequelize.ENUM('unread', 'read'),
          allowNull: false,
          defaultValue: 'unread'
        },
        read_at: {
          type: 'DATETIME(3)',
          allowNull: true
        }
      },
      { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_general_ci' }
    );

    await queryInterface.addConstraint('notification_recipients', {
      fields: ['notification_id', 'recipient_user_id'],
      type: 'unique',
      name: 'notification_recipients_notification_user_unique'
    });
    await queryInterface.addConstraint('notification_recipients', {
      fields: ['notification_id'],
      type: 'foreign key',
      name: 'notification_recipients_notification_id_foreign_key',
      references: { table: 'notifications', field: 'notification_id' },
      onDelete: 'RESTRICT',
      onUpdate: 'RESTRICT'
    });
    await queryInterface.addConstraint('notification_recipients', {
      fields: ['recipient_user_id'],
      type: 'foreign key',
      name: 'notification_recipients_recipient_user_id_foreign_key',
      references: { table: 'users', field: 'user_id' },
      onDelete: 'RESTRICT',
      onUpdate: 'RESTRICT'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('notification_recipients');
  }
};
