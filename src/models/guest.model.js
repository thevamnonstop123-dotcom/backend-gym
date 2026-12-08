'use strict';

module.exports = (sequelize, DataTypes) => {
  const Guest = sequelize.define(
    'Guest',
    {
      guest_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      full_name: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      phone: {
        type: DataTypes.STRING(40),
        allowNull: true,
        unique: true,
      },
      guest_type: {
        type: DataTypes.ENUM('daily_pass', 'class', 'both'),
        allowNull: false,
      },
      visit_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      last_visited_at: {
        type: DataTypes.DATE,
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
      tableName: 'guests',
      timestamps: false,
    }
  );

  Guest.associate = (models) => {
    Guest.hasMany(models.Payment, { foreignKey: 'guest_id', as: 'payments' });
    Guest.hasMany(models.ClassAttendance, { foreignKey: 'guest_id', as: 'classAttendances' });
  };

  return Guest;
};