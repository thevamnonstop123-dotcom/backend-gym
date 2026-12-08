'use strict';

module.exports = (sequelize, DataTypes) => {
  const GymMemberAttendance = sequelize.define(
    'GymMemberAttendance',
    {
      attendance_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      checked_in_by: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      checked_out_by: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
      },
      check_in_at: {
        type: DataTypes.DATE(3),
        allowNull: false,
      },
      check_out_at: {
        type: DataTypes.DATE(3),
        allowNull: true,
      },
    },
    {
      tableName: 'gym_member_attendances',
      timestamps: false,
    }
  );

  GymMemberAttendance.associate = (models) => {
    GymMemberAttendance.belongsTo(models.Member, { foreignKey: 'member_id', as: 'member' });
    GymMemberAttendance.belongsTo(models.User, { foreignKey: 'checked_in_by', as: 'checkedInByUser' });
    GymMemberAttendance.belongsTo(models.User, { foreignKey: 'checked_out_by', as: 'checkedOutByUser' });
  };

  return GymMemberAttendance;
};