
'use strict';

module.exports = function initializeStaff(sequelize, DataTypes) {
  return sequelize.define(
    'Staff',
    {
      staffId: {
        type: DataTypes.INTEGER.UNSIGNED,
        field: 'staff_id',
        allowNull: false,
        autoIncrement: true,
        primaryKey: true
      },
      userId: {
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
      fullName: {
        type: DataTypes.STRING(150),
        field: 'full_name',
        allowNull: false
      },
      phone: {
        type: DataTypes.STRING(30),
        allowNull: true,
        unique: 'staff_phone_unique'
      },
      contactEmail: {
        type: DataTypes.STRING(254),
        field: 'contact_email',
        allowNull: true,
        unique: 'staff_contact_email_unique'
      },
      position: {
        type: DataTypes.STRING(100),
        allowNull: true
      },
      hireDate: {
        type: DataTypes.DATEONLY,
        field: 'hire_date',
        allowNull: true
      },
      salaryType: {
        type: DataTypes.ENUM('monthly', 'daily', 'hourly'),
        field: 'salary_type',
        allowNull: true
      },
      baseSalary: {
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
      createdAt: {
        type: DataTypes.DATE(3),
        field: 'created_at',
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP(3)')
      },
      updatedAt: {
        type: DataTypes.DATE(3),
        field: 'updated_at',
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP(3)')
      }
    },
    {
      tableName: 'staff',
      timestamps: true,
      createdAt: 'createdAt',
      updatedAt: 'updatedAt'
    }
  );
};
