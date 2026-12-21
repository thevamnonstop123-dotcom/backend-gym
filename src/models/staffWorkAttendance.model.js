'use strict';

module.exports = (sequelize, DataTypes) => {
  const StaffWorkAttendance = sequelize.define(
    'StaffWorkAttendance',
    {
      staff_work_attendance_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      staff_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      scheduled_in: {
        type: DataTypes.TIME,
        allowNull: false,
      },
      scheduled_out: {
        type: DataTypes.TIME,
        allowNull: false,
      },
      actual_in: {
        type: DataTypes.DATE(3),
        allowNull: true,
      },
      actual_out: {
        type: DataTypes.DATE(3),
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('present', 'late', 'absent'),
        allowNull: false,
        defaultValue: 'present',
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      recorded_by: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
    },
    {
      tableName: 'staff_work_attendance',
      timestamps: false,
    }
  );

  StaffWorkAttendance.associate = (models) => {
    StaffWorkAttendance.belongsTo(models.Staff, { foreignKey: 'staff_id', as: 'staff' });
    StaffWorkAttendance.belongsTo(models.User, { foreignKey: 'recorded_by', as: 'recordedByUser' });
  };

  return StaffWorkAttendance;
};