'use strict';

module.exports = function initializeStaffReport(sequelize, DataTypes) {
  return sequelize.define(
    'StaffReport',
    {
      reportId: {
        type: DataTypes.BIGINT.UNSIGNED,
        field: 'report_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      submittedByUserId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'submitted_by_user_id',
        allowNull: false
      },
      reportType: {
        type: DataTypes.ENUM('class_timetable', 'attendance', 'expense', 'incident', 'general'),
        field: 'report_type',
        allowNull: false,
        defaultValue: 'general'
      },
      relatedClassId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'related_class_id',
        allowNull: true
      },
      title: {
        type: DataTypes.STRING(160),
        allowNull: false
      },
      content: {
        type: DataTypes.TEXT,
        allowNull: false
      },
      status: {
        type: DataTypes.ENUM('submitted', 'reviewed', 'confirmed', 'rejected'),
        allowNull: false,
        defaultValue: 'submitted'
      },
      reviewedByUserId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'reviewed_by_user_id',
        allowNull: true
      },
      reviewedAt: {
        type: DataTypes.DATE(3),
        field: 'reviewed_at',
        allowNull: true
      },
      createdAt: {
        type: DataTypes.DATE(3),
        field: 'created_at',
        allowNull: false
      },
      updatedAt: {
        type: DataTypes.DATE(3),
        field: 'updated_at',
        allowNull: false
      }
    },
    {
      tableName: 'staff_reports',
      timestamps: false
    }
  );
};