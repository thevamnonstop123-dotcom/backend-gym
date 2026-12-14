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
        type: DataTypes.TEXT('long'),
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
      previous_names: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      previous_phones: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      updated_by: {
        type: DataTypes.STRING(50),
        allowNull: true,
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
    Member.hasMany(models.Subscription, {
      foreignKey: 'member_id',
      as: 'subscriptions',
    });
    Member.hasMany(models.Payment, {
      foreignKey: 'member_id',
      as: 'payments',
    });
    if (models.ClassBooking) {
      Member.hasMany(models.ClassBooking, {
        foreignKey: 'member_id',
        as: 'classBookings',
      });
    }
    if (models.ClassAttendance) {
      Member.hasMany(models.ClassAttendance, {
        foreignKey: 'member_id',
        as: 'classAttendances',
      });
    }
    if (models.GymMemberAttendance) {
      Member.hasMany(models.GymMemberAttendance, {
        foreignKey: 'member_id',
        as: 'gymAttendances',
      });
    }
    if (models.Notification) {
      Member.hasMany(models.Notification, {
        foreignKey: 'member_id',
        as: 'notifications',
      });
    }
  };

  return Member;
};