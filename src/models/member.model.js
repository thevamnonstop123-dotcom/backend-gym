'use strict';

module.exports = (sequelize, DataTypes) => {
  const Member = sequelize.define(
    'Member',
    {
      member_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      member_code: {
        type: DataTypes.STRING(30),
        allowNull: false,
        unique: true,
      },
      full_name: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      image: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      email: {
        type: DataTypes.STRING(150),
        allowNull: true,
        unique: true,
      },
      phone: {
        type: DataTypes.STRING(30),
        allowNull: false,
      },
      stripe_customer_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
        unique: true,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'blocked'),
        allowNull: false,
        defaultValue: 'active',
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'members',
      timestamps: false,
    }
  );

  Member.associate = (models) => {
    Member.hasMany(models.Subscription, { foreignKey: 'member_id', as: 'subscriptions' });
    Member.hasMany(models.Payment, { foreignKey: 'member_id', as: 'payments' });
    Member.hasMany(models.ClassBooking, { foreignKey: 'member_id', as: 'classBookings' });
    Member.hasMany(models.ClassAttendance, { foreignKey: 'member_id', as: 'classAttendances' });
    Member.hasMany(models.GymMemberAttendance, { foreignKey: 'member_id', as: 'gymAttendances' });
    Member.hasMany(models.Notification, { foreignKey: 'member_id', as: 'notifications' });
  };

  return Member;
};