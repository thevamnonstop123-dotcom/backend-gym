'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const initializeRole = require('./role.model');
const initializeUser = require('./user.model');
const initializeStaff = require('./staff.model');
const initializeAuthSession = require('./auth-session.model');

const Role = initializeRole(sequelize, DataTypes);
const User = initializeUser(sequelize, DataTypes);
const Staff = initializeStaff(sequelize, DataTypes);
const AuthSession = initializeAuthSession(sequelize, DataTypes);

Role.hasMany(User, {
  foreignKey: 'roleId',
  sourceKey: 'roleId',
  as: 'users'
});

User.belongsTo(Role, {
  foreignKey: 'roleId',
  targetKey: 'roleId',
  as: 'role'
});

User.hasOne(Staff, {
  foreignKey: 'userId',
  sourceKey: 'userId',
  as: 'staff'
});

Staff.belongsTo(User, {
  foreignKey: 'userId',
  targetKey: 'userId',
  as: 'user'
});

User.hasMany(AuthSession, {
  foreignKey: 'userId',
  sourceKey: 'userId',
  as: 'authSessions'
});

AuthSession.belongsTo(User, {
  foreignKey: 'userId',
  targetKey: 'userId',
  as: 'user'
});

AuthSession.belongsTo(AuthSession, {
  foreignKey: 'replacedBySessionId',
  targetKey: 'sessionId',
  as: 'replacedBySession'
});

module.exports = { sequelize, Role, User, Staff, AuthSession };
