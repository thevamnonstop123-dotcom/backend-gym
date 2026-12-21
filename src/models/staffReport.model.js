'use strict';

module.exports = (sequelize, DataTypes) => {
  const StaffReport = sequelize.define(
    'StaffReport',
    {
      report_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      submitted_by_user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      report_type: {
        type: DataTypes.ENUM('class_timetable', 'attendance', 'expense', 'incident', 'general'),
        allowNull: false,
      },
      related_class_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      title: {
        type: DataTypes.STRING(160),
        allowNull: false,
      },
      content: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('submitted', 'reviewed', 'confirmed', 'rejected'),
        allowNull: false,
        defaultValue: 'submitted',
      },
      reviewed_by_user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      reviewed_at: {
        type: DataTypes.DATE(3),
        allowNull: true,
      },
      created_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
      },
      updated_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
      },
    },
    {
      tableName: 'staff_reports',
      timestamps: false,
    }
  );

  StaffReport.associate = (models) => {
    StaffReport.belongsTo(models.User, { foreignKey: 'submitted_by_user_id', as: 'submittedByUser' });
    StaffReport.belongsTo(models.User, { foreignKey: 'reviewed_by_user_id', as: 'reviewedByUser' });
    StaffReport.belongsTo(models.GymClass, { foreignKey: 'related_class_id', as: 'relatedClass' });
    StaffReport.hasMany(models.Notification, { foreignKey: 'report_id', as: 'notifications' });
  };

  return StaffReport;
};