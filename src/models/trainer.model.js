'use strict';

module.exports = (sequelize, DataTypes) => {
  const Trainer = sequelize.define(
    'Trainer',
    {
      trainer_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      staff_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        unique: true,
      },
      specialty: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      session_rate: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      bio: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'Active',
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
      tableName: 'trainers',
      timestamps: false,
    }
  );

  Trainer.associate = (models) => {
    Trainer.belongsTo(models.Staff, { foreignKey: 'staff_id', as: 'staff' });
    Trainer.hasMany(models.GymClass, { foreignKey: 'trainer_id', as: 'classes' });
  };

  return Trainer;
};