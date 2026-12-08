'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('class_attendance', {
      class_attendance_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      attendance_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      class_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: {
          model: 'gym_classes',
          key: 'class_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      member_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: {
          model: 'members',
          key: 'member_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      guest_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: {
          model: 'guests',
          key: 'guest_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      booking_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        unique: true,
        references: {
          model: 'class_bookings',
          key: 'booking_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      checked_in_at: {
        type: Sequelize.DATE(3),
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM('attended', 'missed', 'cancelled'),
        allowNull: false,
        defaultValue: 'attended',
      },
      recorded_by: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: {
          model: 'users',
          key: 'user_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
    });

    await queryInterface.addIndex('class_attendance', ['attendance_date', 'class_id', 'member_id'], {
      unique: true,
      name: 'uq_class_attendance_slot_member',
    });

    await queryInterface.addIndex('class_attendance', ['attendance_date', 'class_id', 'guest_id'], {
      unique: true,
      name: 'uq_class_attendance_slot_guest',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('class_attendance');
  },
};