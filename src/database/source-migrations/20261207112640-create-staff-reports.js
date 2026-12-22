'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('staff_reports', {
      report_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      submitted_by_user_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      report_type: {
        type: Sequelize.ENUM('class_timetable', 'attendance', 'expense', 'incident', 'general'),
        allowNull: false,
        defaultValue: 'general'
      },
      related_class_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        references: { model: 'gym_classes', key: 'class_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      title: {
        type: Sequelize.STRING(160),
        allowNull: false
      },
      content: {
        type: Sequelize.TEXT,
        allowNull: false
      },
      status: {
        type: Sequelize.ENUM('submitted', 'reviewed', 'confirmed', 'rejected'),
        allowNull: false,
        defaultValue: 'submitted'
      },
      reviewed_by_user_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      reviewed_at: {
        type: Sequelize.DATE(3),
        allowNull: true
      },
      created_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)')
      },
      updated_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)')
      }
    });

    await queryInterface.addIndex('staff_reports', ['submitted_by_user_id'], {
      name: 'idx_staff_reports_submitted_by'
    });
    await queryInterface.addIndex('staff_reports', ['related_class_id'], {
      name: 'idx_staff_reports_class_id'
    });
    await queryInterface.addIndex('staff_reports', ['status'], {
      name: 'idx_staff_reports_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('staff_reports');
  }
};