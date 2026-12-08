'use strict';

module.exports = function initializeStaff(sequelize, DataTypes) {
  return sequelize.define(
    'Staff',
    {
      staff_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'staff_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      user_id: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'user_id',
        allowNull: true,
        unique: 'staff_user_id_unique',
        references: {
          model: 'users',
          key: 'user_id'
        },
        onDelete: 'RESTRICT',
        onUpdate: 'RESTRICT'
      },
      full_name: {
        type: DataTypes.STRING(150),
        field: 'full_name',
        allowNull: false
      },
      phone: {
        type: DataTypes.STRING(30),
        allowNull: true,
        unique: 'staff_phone_unique'
      },
      contact_email: {
        type: DataTypes.STRING(254),
        field: 'contact_email',
        allowNull: true,
        unique: 'staff_contact_email_unique'
      },
      position: {
        type: DataTypes.STRING(100),
        allowNull: true
      },
      hire_date: {
        type: DataTypes.DATEONLY,
        field: 'hire_date',
        allowNull: true
      },
      salary_type: {
        type: DataTypes.ENUM('monthly', 'daily', 'hourly'),
        field: 'salary_type',
        allowNull: true
      },
      base_salary: {
        type: DataTypes.DECIMAL(12, 2),
        field: 'base_salary',
        allowNull: true
      },
      image: {
        type: DataTypes.STRING(255),
        allowNull: true
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'Active',
        validate: {
          isIn: [['Active', 'Inactive']]
        }
      },
      created_at: {
        type: DataTypes.DATE(3),
        field: 'created_at',
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP(3)')
      },
      updated_at: {
        type: DataTypes.DATE(3),
        field: 'updated_at',
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP(3)')
      }
    },
    {
      tableName: 'staff',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at'
    }
  );
};