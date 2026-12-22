'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('class_bookings', {
      booking_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      class_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'gym_classes', key: 'class_id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      member_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'members', key: 'member_id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      booked_by: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      status: {
        type: Sequelize.ENUM('booked', 'cancelled', 'no_show'),
        allowNull: false,
        defaultValue: 'booked'
      },
      booked_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)')
      },
      cancelled_at: {
        type: Sequelize.DATE(3),
        allowNull: true
      },
      cancelled_by: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });

    await queryInterface.addIndex('class_bookings', ['class_id'], {
      name: 'idx_class_bookings_class_id'
    });
    await queryInterface.addIndex('class_bookings', ['member_id'], {
      name: 'idx_class_bookings_member_id'
    });
    await queryInterface.addIndex('class_bookings', ['status'], {
      name: 'idx_class_bookings_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('class_bookings');
  }
};
