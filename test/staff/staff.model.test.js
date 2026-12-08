'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { DataTypes, Sequelize } = require('sequelize');
const initializeStaff = require('../../src/models/staff.model');

test('Staff maps optional compensation and image-reference fields to database columns', () => {
  const sequelize = new Sequelize('otm_gym_test', 'test', 'test', {
    dialect: 'mysql',
    logging: false
  });
  const Staff = initializeStaff(sequelize, DataTypes);

  assert.equal(Staff.rawAttributes.salaryType.field, 'salary_type');
  assert.equal(Staff.rawAttributes.salaryType.type.key, 'ENUM');
  assert.deepEqual(Staff.rawAttributes.salaryType.values, ['monthly', 'daily', 'hourly']);
  assert.equal(Staff.rawAttributes.salaryType.allowNull, true);
  assert.equal(Staff.rawAttributes.baseSalary.field, 'base_salary');
  assert.equal(Staff.rawAttributes.baseSalary.type.toString(), 'DECIMAL(12,2)');
  assert.equal(Staff.rawAttributes.baseSalary.allowNull, true);
  assert.equal(Staff.rawAttributes.image.field, 'image');
  assert.equal(Staff.rawAttributes.image.type.toString(), 'VARCHAR(255)');
  assert.equal(Staff.rawAttributes.image.allowNull, true);
  assert.equal(Staff.rawAttributes.phone.unique, 'staff_phone_unique');
  assert.equal(Staff.rawAttributes.contactEmail.unique, 'staff_contact_email_unique');

  return sequelize.close();
});
