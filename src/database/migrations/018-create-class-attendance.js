'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('class_attendance', {
      class_attendance_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      attendance_date: {
        type: Sequelize.DATEONLY,
        allowNull: false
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
        allowNull: true,
        references: { model: 'members', key: 'member_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      guest_name: {
        type: Sequelize.STRING(120),
        allowNull: true
      },
      guest_phone: {
        type: Sequelize.STRING(30),
        allowNull: true
      },
      booking_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'class_bookings', key: 'booking_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      checked_in_at: {
        type: Sequelize.DATE(3),
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('attended', 'missed', 'cancelled'),
        allowNull: false,
        defaultValue: 'attended'
      },
      recorded_by: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      }
    }, { charset: 'utf8mb4', collate: 'utf8mb4_general_ci' });

    await queryInterface.addIndex(
      'class_attendance',
      ['attendance_date', 'class_id', 'member_id'],
      { unique: true, name: 'uq_class_attendance_date_class_member' }
    );
    await queryInterface.addIndex(
      'class_attendance',
      ['attendance_date', 'class_id', 'guest_phone'],
      {
        unique: true,
        name: 'uq_class_attendance_date_class_guest_phone'
      }
    );
    await queryInterface.addIndex('class_attendance', ['class_id'], {
      name: 'idx_class_attendance_class_id'
    });
    await queryInterface.addIndex('class_attendance', ['member_id'], {
      name: 'idx_class_attendance_member_id'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('class_attendance');
  }
};
