'use strict';

// This guarded suite is intentionally invoked only by npm run test:db.

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const test = require('node:test');
const { Sequelize } = require('sequelize');
const { getDatabaseConfig } = require('../src/config/env');
const databaseModels = require('../src/models');
const initializeAuthSession = require('../src/models/auth-session.model');
const initializeRole = require('../src/models/role.model');
const initializeStaff = require('../src/models/staff.model');
const initializeUser = require('../src/models/user.model');
const { AdminLifecycleConflictError, changeAdminStatus } = require('../src/scripts/admin-lifecycle');
const { revokeAllSessions, validateConnection } = require('../src/scripts/revoke-all-sessions');
const {
  login,
  refresh,
  logout,
  logoutAll,
  AuthenticationError,
  RefreshAuthenticationError
} = require('../src/services/auth.service');
const { listUnlinkedUsers } = require('../src/services/user.service');
const {
  assignStaffAccount,
  changeStaffRole,
  changeStaffStatus,
  createStaff,
  updateStaff,
  StaffAccountAssignmentConflictError,
  StaffAccountAssignmentUnavailableError,
  StaffStatusChangeUnavailableError
} = require('../src/services/staff/staff.service');
const { hashPassword } = require('../src/utils/password');
const { hashRefreshToken, verifyAccessToken } = require('../src/utils/token');
const { deleteStaffImage, uploadStaffImage } = require('../src/services/staff/staff-image.service');

const backendDirectory = path.resolve(__dirname, '..');
const sequelizeCli = path.join(
  backendDirectory,
  'node_modules',
  'sequelize-cli',
  'lib',
  'sequelize'
);
const seederName = '20261202000004-initialize-system-roles.js';
const systemRoles = ['Admin', 'Receptionist', 'Trainer', 'Accountant'];

const migrationNames = require('node:fs')
  .readdirSync(
    path.join(backendDirectory, 'src', 'database', 'migrations')
  )
  .filter((filename) => /^\d{14}-.+\.js$/.test(filename))
  .sort();

const expectedModelTables = {
  Role: 'roles',
  User: 'users',
  Staff: 'staff',
  AuthSession: 'auth_sessions',
  Member: 'members',
  Guest: 'guests',
  MembershipPlan: 'membership_plans',
  MembershipSettings: 'membership_settings',
  DailyPass: 'daily_passes',
  Promotion: 'promotions',
  Equipment: 'equipment',
  ExpenseCategory: 'expense_categories',
  Trainer: 'trainers',
  Subscription: 'subscriptions',
  GymClass: 'gym_classes',
  GymMemberAttendance: 'gym_member_attendances',
  StaffWorkAttendance: 'staff_work_attendance',
  Expense: 'expenses',
  Payment: 'payments',
  ClassBooking: 'class_bookings',
  StaffReport: 'staff_reports',
  ClassAttendance: 'class_attendance',
  Notification: 'notifications',
  NotificationRecipient: 'notification_recipients'
};
const expectedAssociations = [
  ['Role', 'users', 'HasMany', 'User', 'roleId'], ['User', 'role', 'BelongsTo', 'Role', 'roleId'],
  ['User', 'staff', 'HasOne', 'Staff', 'userId'], ['Staff', 'user', 'BelongsTo', 'User', 'userId'],
  ['User', 'authSessions', 'HasMany', 'AuthSession', 'userId'], ['AuthSession', 'user', 'BelongsTo', 'User', 'userId'],
  ['AuthSession', 'replacedBySession', 'BelongsTo', 'AuthSession', 'replacedBySessionId'],
  ['Staff', 'trainer', 'HasOne', 'Trainer', 'staffId'], ['Trainer', 'staff', 'BelongsTo', 'Staff', 'staffId'],
  ['Member', 'subscriptions', 'HasMany', 'Subscription', 'member_id'], ['Subscription', 'member', 'BelongsTo', 'Member', 'member_id'],
  ['MembershipPlan', 'subscriptions', 'HasMany', 'Subscription', 'plan_id'], ['Subscription', 'membershipPlan', 'BelongsTo', 'MembershipPlan', 'plan_id'],
  ['Promotion', 'subscriptions', 'HasMany', 'Subscription', 'promotion_id'], ['Subscription', 'promotion', 'BelongsTo', 'Promotion', 'promotion_id'],
  ['Trainer', 'gymClasses', 'HasMany', 'GymClass', 'trainerId'], ['GymClass', 'trainer', 'BelongsTo', 'Trainer', 'trainerId'],
  ['User', 'createdGymClasses', 'HasMany', 'GymClass', 'createdBy'], ['GymClass', 'createdByUser', 'BelongsTo', 'User', 'createdBy'],
  ['Member', 'gymMemberAttendances', 'HasMany', 'GymMemberAttendance', 'memberId'], ['GymMemberAttendance', 'member', 'BelongsTo', 'Member', 'memberId'],
  ['User', 'gymAttendancesCheckedIn', 'HasMany', 'GymMemberAttendance', 'checkedInBy'], ['GymMemberAttendance', 'checkedInByUser', 'BelongsTo', 'User', 'checkedInBy'],
  ['User', 'gymAttendancesCheckedOut', 'HasMany', 'GymMemberAttendance', 'checkedOutBy'], ['GymMemberAttendance', 'checkedOutByUser', 'BelongsTo', 'User', 'checkedOutBy'],
  ['Staff', 'workAttendances', 'HasMany', 'StaffWorkAttendance', 'staffId'], ['StaffWorkAttendance', 'staff', 'BelongsTo', 'Staff', 'staffId'],
  ['User', 'recordedStaffWorkAttendances', 'HasMany', 'StaffWorkAttendance', 'recordedBy'], ['StaffWorkAttendance', 'recordedByUser', 'BelongsTo', 'User', 'recordedBy'],
  ['ExpenseCategory', 'expenses', 'HasMany', 'Expense', 'categoryId'], ['Expense', 'expenseCategory', 'BelongsTo', 'ExpenseCategory', 'categoryId'],
  ['User', 'recordedExpenses', 'HasMany', 'Expense', 'recordedBy'], ['Expense', 'recordedByUser', 'BelongsTo', 'User', 'recordedBy'],
  ['Member', 'payments', 'HasMany', 'Payment', 'member_id'], ['Guest', 'payments', 'HasMany', 'Payment', 'guest_id'],
  ['Subscription', 'payments', 'HasMany', 'Payment', 'subscription_id'], ['DailyPass', 'payments', 'HasMany', 'Payment', 'daily_pass_id'],
  ['Payment', 'member', 'BelongsTo', 'Member', 'member_id'], ['Payment', 'guest', 'BelongsTo', 'Guest', 'guest_id'],
  ['Payment', 'subscription', 'BelongsTo', 'Subscription', 'subscription_id'], ['Payment', 'dailyPass', 'BelongsTo', 'DailyPass', 'daily_pass_id'],
  ['Payment', 'settledFromPayment', 'BelongsTo', 'Payment', 'settled_from_payment_id'],
  ['Payment', 'settlementPayments', 'HasMany', 'Payment', 'settled_from_payment_id'],
  ['GymClass', 'classBookings', 'HasMany', 'ClassBooking', 'classId'], ['ClassBooking', 'gymClass', 'BelongsTo', 'GymClass', 'classId'],
  ['Member', 'classBookings', 'HasMany', 'ClassBooking', 'memberId'], ['ClassBooking', 'member', 'BelongsTo', 'Member', 'memberId'],
  ['User', 'classBookingsCreated', 'HasMany', 'ClassBooking', 'bookedBy'], ['ClassBooking', 'bookedByUser', 'BelongsTo', 'User', 'bookedBy'],
  ['User', 'classBookingsCancelled', 'HasMany', 'ClassBooking', 'cancelledBy'], ['ClassBooking', 'cancelledByUser', 'BelongsTo', 'User', 'cancelledBy'],
  ['User', 'submittedReports', 'HasMany', 'StaffReport', 'submittedByUserId'], ['StaffReport', 'submittedByUser', 'BelongsTo', 'User', 'submittedByUserId'],
  ['User', 'reviewedReports', 'HasMany', 'StaffReport', 'reviewedByUserId'], ['StaffReport', 'reviewedByUser', 'BelongsTo', 'User', 'reviewedByUserId'],
  ['GymClass', 'staffReports', 'HasMany', 'StaffReport', 'relatedClassId'], ['StaffReport', 'relatedGymClass', 'BelongsTo', 'GymClass', 'relatedClassId'],
  ['GymClass', 'classAttendances', 'HasMany', 'ClassAttendance', 'classId'], ['ClassAttendance', 'gymClass', 'BelongsTo', 'GymClass', 'classId'],
  ['Member', 'classAttendances', 'HasMany', 'ClassAttendance', 'memberId'], ['ClassAttendance', 'member', 'BelongsTo', 'Member', 'memberId'],
  ['Guest', 'classAttendances', 'HasMany', 'ClassAttendance', 'guestId'], ['ClassAttendance', 'guest', 'BelongsTo', 'Guest', 'guestId'],
  ['ClassBooking', 'classAttendance', 'HasOne', 'ClassAttendance', 'bookingId'], ['ClassAttendance', 'classBooking', 'BelongsTo', 'ClassBooking', 'bookingId'],
  ['User', 'recordedClassAttendances', 'HasMany', 'ClassAttendance', 'recordedBy'], ['ClassAttendance', 'recordedByUser', 'BelongsTo', 'User', 'recordedBy'],
  ['User', 'createdNotifications', 'HasMany', 'Notification', 'createdByUserId'], ['Notification', 'createdByUser', 'BelongsTo', 'User', 'createdByUserId'],
  ['Member', 'notifications', 'HasMany', 'Notification', 'memberId'], ['Notification', 'member', 'BelongsTo', 'Member', 'memberId'],
  ['Subscription', 'notifications', 'HasMany', 'Notification', 'subscriptionId'], ['Notification', 'subscription', 'BelongsTo', 'Subscription', 'subscriptionId'],
  ['StaffReport', 'notifications', 'HasMany', 'Notification', 'reportId'], ['Notification', 'staffReport', 'BelongsTo', 'StaffReport', 'reportId'],
  ['GymClass', 'notifications', 'HasMany', 'Notification', 'relatedClassId'], ['Notification', 'relatedGymClass', 'BelongsTo', 'GymClass', 'relatedClassId'],
  ['Notification', 'recipients', 'HasMany', 'NotificationRecipient', 'notificationId'], ['NotificationRecipient', 'notification', 'BelongsTo', 'Notification', 'notificationId'],
  ['User', 'notificationRecipients', 'HasMany', 'NotificationRecipient', 'recipientUserId'], ['NotificationRecipient', 'recipientUser', 'BelongsTo', 'User', 'recipientUserId']
];
const expectedSchemaTables = [
  'auth_sessions',
  'daily_passes',
  'equipment',
  'expense_categories',
  'expenses',
  'guests',
  'gym_classes',
  'gym_member_attendances',
  'members',
  'membership_plans',
  'membership_settings',
  'notification_recipients',
  'notifications',
  'payments',
  'pending_registrations',
  'promotions',
  'roles',
  'staff',
  'staff_reports',
  'staff_work_attendance',
  'subscriptions',
  'trainers',
  'users',
  'class_bookings',
  'class_attendance'
];
expectedSchemaTables.sort();
const foundationTables = ['daily_passes', 'equipment', 'expense_categories', 'guests', 'members', 'membership_plans', 'promotions', 'trainers'];
const remainingTables = expectedSchemaTables.filter((name) => ![
  'auth_sessions', 'roles', 'staff', 'users', ...foundationTables
].includes(name));
const testDatabaseName = process.env.TEST_DB_NAME;

if (process.env.NODE_ENV !== 'test') {
  throw new Error('Database integration tests require NODE_ENV=test.');
}

if (!testDatabaseName || testDatabaseName.trim() === '') {
  throw new Error('Database integration tests require an explicit TEST_DB_NAME.');
}

const testConfig = getDatabaseConfig('test');
const developmentConfig = getDatabaseConfig('development');

function isLoopbackHost(host) {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

if (!isLoopbackHost(testConfig.host)) {
  throw new Error('Database integration tests require a loopback DB_HOST.');
}

if (testConfig.database !== testDatabaseName) {
  throw new Error('TEST_DB_NAME does not match the configured test database.');
}

if (testConfig.database === developmentConfig.database) {
  throw new Error('TEST_DB_NAME must not match DB_NAME.');
}

if (/prod(uction)?/i.test(testConfig.database)) {
  throw new Error('Database integration tests refuse production-named databases.');
}

const sequelize = new Sequelize(
  testConfig.database,
  testConfig.username,
  testConfig.password,
  {
    host: testConfig.host,
    port: testConfig.port,
    dialect: testConfig.dialect,
    logging: false,
    dialectOptions: testConfig.dialectOptions
  }
);

const temporaryRecords = {
  userId: null,
  additionalUserIds: [],
  userEmails: [],
  staffIds: [],
  staffNames: [],
  sessionIds: [],
  sessionTokenHashes: []
};
let sequence = 0;

function nextValue() {
  sequence += 1;
  return sequence;
}

function nextEmail() {
  return `db-integration-${Date.now()}-${nextValue()}@example.test`;
}

function nextTokenHash() {
  return nextValue().toString(16).padStart(64, '0');
}

function nextTokenFamily() {
  return `00000000-0000-4000-8000-${nextValue().toString().padStart(12, '0')}`;
}

function normalizeDecimal(value, precision, scale, label) {
  assert.ok(
    Number.isInteger(precision) &&
      Number.isInteger(scale) &&
      precision > 0 &&
      scale >= 0 &&
      scale <= precision,
    `${label} has valid DECIMAL precision and scale`
  );
  const match = /^([+-]?)(\d+)(?:\.(\d*))?$/.exec(String(value).trim());
  assert.ok(match, `${label} is a decimal value`);

  const [, sign, integerPart, fractionPart = ''] = match;
  const integerDigits = integerPart.replace(/^0+/, '');
  assert.ok(integerDigits.length <= precision - scale, `${label} fits DECIMAL precision`);
  assert.ok(
    fractionPart.length <= scale || /^0*$/.test(fractionPart.slice(scale)),
    `${label} fits DECIMAL scale`
  );

  const fraction = fractionPart.slice(0, scale).padEnd(scale, '0');
  const isZero = integerDigits === '' && /^0*$/.test(fraction);
  const normalized = scale === 0
    ? integerDigits || '0'
    : `${integerDigits || '0'}.${fraction}`;
  return `${sign === '-' && !isZero ? '-' : ''}${normalized}`;
}

function assertCompatibleColumnType(attribute, column, label) {
  const type = attribute.type.key;
  const physical = column.COLUMN_TYPE.toLowerCase();
  const length = attribute.type.options?.length;
  if (type === 'STRING' || type === 'CHAR') {
    // The column must be able to store everything the model declares. The model may
    // declare a shorter capacity than the column (e.g. Payment.reference_id
    // STRING(100) against varchar(120)); declaring more than the column holds is a
    // genuine incompatibility and still fails here.
    const expectedPrefix = type === 'STRING' ? 'varchar' : 'char';
    const physicalCapacity = new RegExp(`^${expectedPrefix}\\((\\d+)\\)$`).exec(physical);
    assert.ok(physicalCapacity, `${label} (expected ${expectedPrefix} column)`);
    assert.ok(
      Number(physicalCapacity[1]) >= Number(length),
      `${label} (column capacity ${physicalCapacity[1]} < model length ${length})`
    );
  }
  else if (type === 'DECIMAL') assert.match(physical, new RegExp(`^decimal\\(${attribute.type.options.precision},${attribute.type.options.scale}\\)$`), label);
  else if (type === 'BIGINT') assert.match(physical, /^bigint unsigned$/, label);
  else if (['INTEGER', 'TINYINT'].includes(type)) {
    const unsigned = attribute.type.options?.unsigned ? ' unsigned' : '';
    assert.match(physical, new RegExp(`^${type === 'INTEGER' ? 'int' : 'tinyint'}(\\(1\\))?${unsigned}$`), label);
  }
  else if (type === 'ENUM') assert.match(physical, /^enum\(/, label);
  else if (type === 'DATEONLY') assert.equal(physical, 'date', label);
  else if (type === 'DATE') assert.match(physical, /^(datetime|datetime\(3\)|timestamp)$/, label);
  else if (type === 'TIME') assert.equal(physical, 'time', label);
  else if (type === 'TEXT') {
    const textTypes = {
      tiny: 'tinytext',
      medium: 'mediumtext',
      long: 'longtext'
    };
    assert.equal(physical, textTypes[length] || 'text', label);
  }
  else if (type === 'JSON') assert.equal(physical, 'json', label);
}

async function assertTestDatabase() {
  const rows = await sequelize.query('SELECT DATABASE() AS database_name', {
    type: Sequelize.QueryTypes.SELECT
  });

  assert.equal(rows[0].database_name, testConfig.database);
}

async function withTemporaryModelTables(tableNames, operation) {
  const modelSequelize = databaseModels.sequelize;
  const transaction = await modelSequelize.transaction();
  const database = `\`${testConfig.database.replace(/`/g, '``')}\``;
  const uniqueSuffix = `${process.pid}_${Date.now()}_${nextValue()}`;
  const temporaryTables = new Map();
  const temporaryModels = {};
  const definedModels = [];
  let result;
  let operationError;

  try {
    const databaseRows = await modelSequelize.query(
      'SELECT DATABASE() AS database_name',
      { transaction, type: Sequelize.QueryTypes.SELECT }
    );
    assert.equal(databaseRows[0].database_name, testConfig.database);

    for (const [index, table] of tableNames.entries()) {
      if (!/^[a-z_]+$/.test(table)) {
        throw new Error(`Invalid temporary model table name: ${table}`);
      }
      const sourceModel = Object.values(databaseModels).find((model) => {
        if (typeof model?.getTableName !== 'function') return false;
        const modelTable = model.getTableName();
        return (typeof modelTable === 'string' ? modelTable : modelTable.tableName) === table;
      });
      if (!sourceModel) {
        throw new Error(`No registered Sequelize model maps to ${table}.`);
      }

      const temporaryTable = `test_${table}_${uniqueSuffix}_${index}`;
      temporaryTables.set(table, temporaryTable);
      await modelSequelize.query(
        `CREATE TEMPORARY TABLE \`${temporaryTable}\` LIKE ${database}.\`${table}\``,
        { transaction }
      );

      const modelName = `Test${sourceModel.name}_${uniqueSuffix}_${index}`;
      const attributes = Object.fromEntries(
        Object.entries(sourceModel.rawAttributes).map(([name, attribute]) => [
          name,
          { ...attribute }
        ])
      );
      const temporaryModel = modelSequelize.define(modelName, attributes, {
        tableName: temporaryTable,
        timestamps: sourceModel.options.timestamps,
        freezeTableName: true
      });
      definedModels.push(temporaryModel);
      temporaryModels[sourceModel.name] = temporaryModel;
    }
    result = await operation(transaction, temporaryModels);
  } catch (error) {
    operationError = error;
  }

  const cleanupErrors = [];
  for (const table of [...temporaryTables.values()].reverse()) {
    try {
      await modelSequelize.query(
        `DROP TEMPORARY TABLE IF EXISTS \`${table}\``,
        { transaction }
      );
    } catch (error) {
      cleanupErrors.push(error);
    }
  }

  for (const model of definedModels) {
    modelSequelize.modelManager.removeModel(model);
  }

  if (operationError || cleanupErrors.length > 0) {
    const errors = operationError ? [operationError] : [];
    errors.push(...cleanupErrors);
    const connection = transaction.connection;
    try {
      await transaction.rollback();
    } catch (error) {
      errors.push(error);
    }
    if (cleanupErrors.length > 0 && connection) {
      try {
        await modelSequelize.connectionManager.destroyConnection(connection);
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length === 1) throw errors[0];
    throw new AggregateError(errors, 'Temporary model table operation failed.');
  }

  await transaction.commit();
  return result;
}

async function assertTestDatabaseCollation() {
  const rows = await queryRows(
    `SELECT DEFAULT_CHARACTER_SET_NAME AS charset, DEFAULT_COLLATION_NAME AS collation
     FROM information_schema.schemata
     WHERE schema_name = DATABASE()`
  );

  assert.deepEqual(rows, [{ charset: 'utf8mb4', collation: 'utf8mb4_general_ci' }]);
}

async function assertApplicationCollations() {
  const tables = await queryRows(
    `SELECT TABLE_NAME AS tableName, TABLE_COLLATION AS collation
     FROM information_schema.tables
     WHERE table_schema = DATABASE()
       AND table_name IN ('roles', 'users', 'staff', 'auth_sessions')
     ORDER BY table_name`
  );
  assert.deepEqual(tables, [
    { tableName: 'auth_sessions', collation: 'utf8mb4_general_ci' },
    { tableName: 'roles', collation: 'utf8mb4_general_ci' },
    { tableName: 'staff', collation: 'utf8mb4_general_ci' },
    { tableName: 'users', collation: 'utf8mb4_general_ci' }
  ]);

  const tokenColumns = await queryRows(
    `SELECT COLUMN_NAME AS columnName, CHARACTER_SET_NAME AS charset, COLLATION_NAME AS collation
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'auth_sessions'
       AND column_name IN ('token_hash', 'token_family')
     ORDER BY column_name`
  );
  assert.deepEqual(tokenColumns, [
    { columnName: 'token_family', charset: 'ascii', collation: 'ascii_bin' },
    { columnName: 'token_hash', charset: 'ascii', collation: 'ascii_bin' }
  ]);
}

async function assertFoundationSchema() {
  const columns = await queryRows(
    `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName, COLUMN_TYPE AS columnType,
            IS_NULLABLE AS isNullable
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name IN (:foundationTables)
     ORDER BY table_name, ordinal_position`,
    { foundationTables }
  );
  const actual = Object.fromEntries(foundationTables.map((table) => [table, []]));
  for (const column of columns) {
    actual[column.tableName].push([column.columnName, column.columnType, column.isNullable]);
  }

  assert.deepEqual(actual, {
    daily_passes: [
      ['daily_pass_id', 'bigint unsigned', 'NO'], ['tier', "enum('express','standard','premium')", 'NO'],
      ['price', 'decimal(12,2)', 'NO'], ['currency', 'varchar(10)', 'NO'], ['facilities', 'json', 'YES'],
      ['announced', 'tinyint(1)', 'NO'], ['status', "enum('active','inactive')", 'NO'],
      ['created_at', 'timestamp', 'YES'], ['announced_at', 'datetime', 'YES'],
      ['effective_from', 'date', 'YES'], ['effective_to', 'date', 'YES'], ['history', 'json', 'YES']
    ],
    equipment: [
      ['equipment_id', 'bigint unsigned', 'NO'], ['name', 'varchar(120)', 'NO'], ['quantity', 'int unsigned', 'NO'],
      ['condition_status', "enum('Good','NeedsRepair','OutOfService')", 'NO'], ['last_maintenance_on', 'date', 'YES'],
      ['next_maintenance_on', 'date', 'YES'], ['notes', 'text', 'YES'], ['created_at', 'datetime', 'NO'],
      ['updated_at', 'datetime', 'NO']
    ],
    expense_categories: [
      ['category_id', 'bigint unsigned', 'NO'], ['name', 'varchar(80)', 'NO'],
      ['status', "enum('Active','Inactive')", 'NO']
    ],
    guests: [
      ['guest_id', 'bigint unsigned', 'NO'], ['full_name', 'varchar(120)', 'NO'], ['phone', 'varchar(40)', 'YES'],
      ['guest_type', "enum('daily_pass','class','both')", 'NO'], ['visit_count', 'int unsigned', 'NO'],
      ['last_visited_at', 'datetime', 'YES'], ['created_at', 'timestamp', 'YES'], ['updated_at', 'timestamp', 'YES'],
      ['status', "enum('active','inactive','blocked')", 'NO'], ['active_until', 'date', 'YES']
    ],
    members: [
      ['member_id', 'bigint unsigned', 'NO'], ['member_code', 'varchar(30)', 'NO'], ['full_name', 'varchar(120)', 'NO'],
      ['image', 'longtext', 'YES'], ['email', 'varchar(150)', 'YES'], ['phone', 'varchar(30)', 'NO'],
      ['stripe_customer_id', 'varchar(100)', 'YES'], ['status', "enum('active','inactive','blocked')", 'NO'],
      ['created_at', 'timestamp', 'YES'], ['updated_at', 'timestamp', 'YES'],
      ['previous_names', 'json', 'YES'], ['previous_phones', 'json', 'YES'],
      ['updated_by', 'varchar(50)', 'YES'], ['credit_balance', 'decimal(12,2)', 'NO']
    ],
    membership_plans: [
      ['plan_id', 'bigint unsigned', 'NO'], ['name', 'varchar(100)', 'NO'], ['tier', 'varchar(50)', 'YES'],
      ['duration_months', 'int unsigned', 'NO'], ['price', 'decimal(12,2)', 'NO'],
      ['registration_fee', 'decimal(12,2)', 'NO'], ['facilities', 'json', 'YES'], ['currency', 'varchar(10)', 'NO'],
      ['stripe_price_id', 'varchar(100)', 'YES'], ['announced', 'tinyint(1)', 'NO'],
      ['status', "enum('active','inactive')", 'NO'], ['created_at', 'timestamp', 'YES'],
      ['announced_at', 'datetime', 'YES'], ['effective_from', 'date', 'YES'],
      ['effective_to', 'date', 'YES'], ['history', 'json', 'YES']
    ],
    promotions: [
      ['promotion_id', 'bigint unsigned', 'NO'], ['code', 'varchar(50)', 'NO'],
      ['applicable_to', 'varchar(20)', 'NO'], ['title', 'varchar(120)', 'NO'],
      ['start_date', 'date', 'YES'], ['end_date', 'date', 'YES'], ['max_uses', 'int unsigned', 'YES'],
      ['used_count', 'int unsigned', 'NO'], ['discount_type', "enum('none','percentage','fixed')", 'NO'],
      ['discount_value', 'decimal(12,2)', 'NO'], ['plan_benefits', 'json', 'YES'],
      ['status', "enum('active','inactive','expired')", 'NO'], ['created_at', 'timestamp', 'YES'],
      ['benefit_type', 'varchar(30)', 'YES'], ['discount_percent', 'decimal(5,2)', 'YES'],
      ['discount_amount', 'decimal(12,2)', 'YES'], ['bonus_days', 'int unsigned', 'YES'], ['announced', 'tinyint(1)', 'NO'],
      ['description', 'json', 'YES'], ['announced_at', 'datetime', 'YES'], ['history', 'json', 'YES'],
      ['stripe_coupon_id', 'varchar(100)', 'YES'], ['stripe_promo_code_id', 'varchar(100)', 'YES']
    ],
    trainers: [
      ['trainer_id', 'int unsigned', 'NO'], ['staff_id', 'int unsigned', 'NO'], ['specialty', 'varchar(255)', 'YES'],
      ['session_rate', 'decimal(12,2)', 'YES'], ['bio', 'text', 'YES'], ['status', 'varchar(20)', 'NO'],
      ['created_at', 'datetime(3)', 'NO'], ['updated_at', 'datetime(3)', 'NO']
    ]
  });

  const constraints = await queryRows(
    `SELECT tc.TABLE_NAME AS tableName, tc.CONSTRAINT_NAME AS constraintName, tc.CONSTRAINT_TYPE AS constraintType
     FROM information_schema.table_constraints AS tc
     WHERE tc.constraint_schema = DATABASE()
       AND tc.table_name IN (:foundationTables)
       AND tc.constraint_type IN ('FOREIGN KEY', 'UNIQUE', 'CHECK')
     ORDER BY tc.table_name, tc.constraint_name`,
    { foundationTables }
  );
  const names = constraints.map((constraint) => constraint.constraintName);
  for (const name of [
    'members_member_code_unique', 'members_email_unique', 'members_stripe_customer_id_unique',
    'guests_full_name_phone_unique', 'daily_passes_tier_unique', 'promotions_code_unique',
    'expense_categories_name_unique', 'trainers_staff_id_unique', 'trainers_staff_id_foreign_key',
    'membership_plans_duration_months_positive_check', 'membership_plans_price_non_negative_check',
    'membership_plans_registration_fee_non_negative_check', 'membership_plans_announced_boolean_check',
    'daily_passes_price_non_negative_check', 'daily_passes_announced_boolean_check',
    'daily_passes_effective_date_range_check', 'membership_plans_effective_date_range_check',
    'promotions_date_range_check', 'promotions_used_count_limit_check', 'promotions_benefit_type_check', 'promotions_benefit_values_check',
    'equipment_quantity_non_negative_check', 'equipment_maintenance_date_order_check',
    'trainers_session_rate_non_negative_check', 'trainers_status_check'
  ]) {
    assert.ok(names.includes(name), `Expected constraint ${name}.`);
  }

  const guestUniqueColumns = await queryRows(
    `SELECT INDEX_NAME AS indexName, COLUMN_NAME AS columnName,
            SEQ_IN_INDEX AS sequence, NON_UNIQUE AS nonUnique
     FROM information_schema.statistics
     WHERE table_schema = DATABASE() AND table_name = 'guests'
       AND NON_UNIQUE = 0 AND INDEX_NAME <> 'PRIMARY'
     ORDER BY INDEX_NAME, SEQ_IN_INDEX`
  );
  assert.deepEqual(guestUniqueColumns, [
    { indexName: 'guests_full_name_phone_unique', columnName: 'full_name', sequence: 1, nonUnique: 0 },
    { indexName: 'guests_full_name_phone_unique', columnName: 'phone', sequence: 2, nonUnique: 0 }
  ]);

  const primaryKeys = await queryRows(
    `SELECT TABLE_NAME AS tableName
     FROM information_schema.table_constraints
     WHERE constraint_schema = DATABASE()
       AND table_name IN (:foundationTables)
       AND constraint_type = 'PRIMARY KEY'
     ORDER BY table_name`,
    { foundationTables }
  );
  assert.deepEqual(primaryKeys.map((constraint) => constraint.tableName), foundationTables);
}

async function assertRemainingSchema() {
  const expectedColumns = {
    class_attendance: ['class_attendance_id', 'attendance_date', 'class_id', 'member_id', 'guest_id', 'booking_id', 'checked_in_at', 'status', 'recorded_by'],
    class_bookings: ['booking_id', 'class_id', 'member_id', 'booked_by', 'status', 'booked_at', 'cancelled_at', 'cancelled_by'],
    expenses: ['expense_id', 'category_id', 'recorded_by', 'expense_date', 'amount', 'payment_method', 'reference_no', 'description', 'created_at', 'updated_at'],
    gym_classes: ['class_id', 'trainer_id', 'created_by', 'name', 'starts_at', 'ends_at', 'capacity', 'booked_count', 'status', 'location', 'created_at', 'updated_at'],
    gym_member_attendances: ['attendance_id', 'member_id', 'checked_in_by', 'checked_out_by', 'check_in_at', 'check_out_at'],
    membership_settings: ['id', 'registration_fee'],
    notification_recipients: ['notification_recipient_id', 'notification_id', 'recipient_user_id', 'status', 'read_at'],
    notifications: ['notification_id', 'category', 'source_module', 'target_role', 'created_by_user_id', 'member_id', 'subscription_id', 'report_id', 'related_class_id', 'type', 'title', 'message', 'status', 'created_at'],
    payments: [
      'payment_id', 'receipt_no', 'payment_type', 'member_id', 'guest_id',
      'subscription_id', 'daily_pass_id', 'payment_method', 'amount', 'currency',
      'reference_id', 'stripe_invoice_id', 'stripe_payment_intent_id',
      'receipt_printed', 'print_count', 'paid_at', 'status',
      'created_by_user_id', 'created_by_name', 'created_by_role', 'created_at',
      'item_name_snapshot',
      'base_amount_snapshot', 'promo_code_snapshot', 'discount_amount_snapshot',
      'paid_amount_snapshot',
      'remaining_amount', 'payment_proof_url', 'settled_from_payment_id',
      'settled_from_receipt_no', 'mobile_provider', 'pending_registration_data'
    ],
    pending_registrations: [
      'pending_registration_id', 'member_code', 'full_name', 'image', 'email',
      'phone', 'plan_id', 'promotion_id', 'billing_provider', 'stripe_customer_id',
      'stripe_checkout_session_id', 'registration_fee', 'plan_price',
      'discount_amount', 'total_amount', 'currency', 'status', 'expires_at',
      'completed_member_id', 'completed_subscription_id', 'recorded_by',
      'created_at', 'updated_at'
    ],
    staff_reports: ['report_id', 'submitted_by_user_id', 'report_type', 'related_class_id', 'title', 'content', 'status', 'reviewed_by_user_id', 'reviewed_at', 'created_at', 'updated_at'],
    staff_work_attendance: ['staff_work_attendance_id', 'staff_id', 'date', 'scheduled_in', 'scheduled_out', 'actual_in', 'actual_out', 'status', 'notes', 'recorded_by'],
    subscriptions: [
      'subscription_id', 'subscription_code', 'member_id', 'plan_id', 'promotion_id',
      'billing_provider', 'stripe_subscription_id', 'stripe_customer_id', 'bonus_days',
      'start_date', 'end_date', 'current_period_start', 'current_period_end',
      'trial_ends_at', 'canceled_at', 'cancel_at_period_end', 'status',
      'created_at', 'updated_at', 'plan_name_snapshot', 'duration_months_snapshot',
      'base_price_snapshot', 'registration_fee_snapshot', 'promo_code_snapshot',
      'discount_amount_snapshot', 'final_amount_snapshot',
      'switched_to_subscription_id', 'last_paid_date', 'last_receipt_no', 'renewal_history'
    ]
  };
  const columns = await queryRows(
    `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName
     FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name IN (:remainingTables)
     ORDER BY table_name, ordinal_position`,
    { remainingTables }
  );
  const actual = Object.fromEntries(remainingTables.map((table) => [table, []]));
  for (const column of columns) actual[column.tableName].push(column.columnName);
  assert.deepEqual(actual, expectedColumns);

  const typedColumns = await queryRows(
    `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName, COLUMN_TYPE AS columnType, IS_NULLABLE AS isNullable
     FROM information_schema.columns
     WHERE table_schema = DATABASE() AND (
       (table_name = 'expenses' AND column_name IN ('expense_id', 'category_id', 'amount')) OR
       (table_name = 'gym_classes' AND column_name IN ('class_id', 'starts_at', 'ends_at', 'capacity')) OR
       (table_name = 'payments' AND column_name IN ('payment_id', 'amount', 'receipt_printed', 'print_count', 'base_amount_snapshot', 'paid_amount_snapshot')) OR
       (table_name = 'subscriptions' AND column_name IN ('subscription_id', 'member_id', 'plan_id', 'promotion_id', 'base_price_snapshot', 'final_amount_snapshot')) OR
       (table_name = 'membership_settings' AND column_name IN ('id', 'registration_fee')) OR
       (table_name = 'class_attendance' AND column_name IN ('class_attendance_id', 'attendance_date', 'member_id', 'guest_id'))
     ) ORDER BY table_name, column_name`
  );
  assert.deepEqual(typedColumns, [
    { tableName: 'class_attendance', columnName: 'attendance_date', columnType: 'date', isNullable: 'NO' },
    { tableName: 'class_attendance', columnName: 'class_attendance_id', columnType: 'bigint unsigned', isNullable: 'NO' },
    { tableName: 'class_attendance', columnName: 'guest_id', columnType: 'bigint unsigned', isNullable: 'YES' },
    { tableName: 'class_attendance', columnName: 'member_id', columnType: 'bigint unsigned', isNullable: 'YES' },
    { tableName: 'expenses', columnName: 'amount', columnType: 'decimal(12,2)', isNullable: 'NO' },
    { tableName: 'expenses', columnName: 'category_id', columnType: 'bigint unsigned', isNullable: 'NO' },
    { tableName: 'expenses', columnName: 'expense_id', columnType: 'bigint unsigned', isNullable: 'NO' },
    { tableName: 'gym_classes', columnName: 'capacity', columnType: 'int unsigned', isNullable: 'NO' },
    { tableName: 'gym_classes', columnName: 'class_id', columnType: 'int unsigned', isNullable: 'NO' },
    { tableName: 'gym_classes', columnName: 'ends_at', columnType: 'datetime(3)', isNullable: 'NO' },
    { tableName: 'gym_classes', columnName: 'starts_at', columnType: 'datetime(3)', isNullable: 'NO' },
    { tableName: 'membership_settings', columnName: 'id', columnType: 'tinyint unsigned', isNullable: 'NO' },
    { tableName: 'membership_settings', columnName: 'registration_fee', columnType: 'decimal(12,2)', isNullable: 'NO' },
    { tableName: 'payments', columnName: 'amount', columnType: 'decimal(12,2)', isNullable: 'NO' },
    { tableName: 'payments', columnName: 'base_amount_snapshot', columnType: 'decimal(12,2)', isNullable: 'YES' },
    { tableName: 'payments', columnName: 'paid_amount_snapshot', columnType: 'decimal(12,2)', isNullable: 'YES' },
    { tableName: 'payments', columnName: 'payment_id', columnType: 'bigint unsigned', isNullable: 'NO' },
    { tableName: 'payments', columnName: 'print_count', columnType: 'int unsigned', isNullable: 'NO' },
    { tableName: 'payments', columnName: 'receipt_printed', columnType: 'tinyint(1)', isNullable: 'NO' },
    { tableName: 'subscriptions', columnName: 'base_price_snapshot', columnType: 'decimal(12,2)', isNullable: 'YES' },
    { tableName: 'subscriptions', columnName: 'final_amount_snapshot', columnType: 'decimal(12,2)', isNullable: 'YES' },
    { tableName: 'subscriptions', columnName: 'member_id', columnType: 'bigint unsigned', isNullable: 'NO' },
    { tableName: 'subscriptions', columnName: 'plan_id', columnType: 'bigint unsigned', isNullable: 'NO' },
    { tableName: 'subscriptions', columnName: 'promotion_id', columnType: 'bigint unsigned', isNullable: 'YES' },
    { tableName: 'subscriptions', columnName: 'subscription_id', columnType: 'bigint unsigned', isNullable: 'NO' }
  ]);
  const names = (await queryRows(
    `SELECT CONSTRAINT_NAME AS name FROM information_schema.table_constraints
     WHERE constraint_schema = DATABASE() AND table_name IN (:remainingTables)
       AND constraint_type IN ('FOREIGN KEY', 'UNIQUE', 'CHECK')`, { remainingTables }
  )).map((constraint) => constraint.name);
  for (const name of [
    'subscriptions_stripe_subscription_id_unique',
    'subscriptions_date_range_check',
    'gym_classes_capacity_positive_check',
    'gym_classes_time_order_check',
    'expenses_amount_positive_check',
    'payments_receipt_no_unique',
    'payments_receipt_printed_boolean_check',
    'payments_amount_non_negative_check',
    'class_attendance_class_date_member_unique',
    'class_attendance_class_date_guest_unique',
    'class_attendance_booking_id_unique',
    'class_attendance_exactly_one_participant_check',
    'notification_recipients_notification_user_unique',
    'membership_settings_registration_fee_non_negative_check',
    'membership_settings_singleton_check',
    'stripe_checkout_session_id'
  ]) assert.ok(names.includes(name), `Expected constraint ${name}.`);
}

async function tableNames() {
  const rows = await sequelize.query('SHOW TABLES', {
    type: Sequelize.QueryTypes.SELECT
  });

  return rows.map((row) => Object.values(row)[0]).sort();
}

async function queryRows(sql, replacements = {}) {
  return sequelize.query(sql, {
    replacements,
    type: Sequelize.QueryTypes.SELECT
  });
}

function runCli(...arguments_) {
  assert.ok(require('node:fs').existsSync(sequelizeCli), 'sequelize-cli is required.');
  execFileSync(process.execPath, [sequelizeCli, ...arguments_], {
    cwd: backendDirectory,
    env: process.env,
    encoding: 'utf8',
    stdio: 'pipe'
  });
}

function createLifecycleModels(connection) {
  return {
    sequelize: connection,
    Role: initializeRole(connection, Sequelize.DataTypes),
    User: initializeUser(connection, Sequelize.DataTypes),
    Staff: initializeStaff(connection, Sequelize.DataTypes),
    AuthSession: initializeAuthSession(connection, Sequelize.DataTypes)
  };
}

function createTestConnection() {
  return new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
    host: testConfig.host,
    port: testConfig.port,
    dialect: testConfig.dialect,
    logging: false,
    dialectOptions: testConfig.dialectOptions
  });
}

function createAuthenticationConfig() {
  return {
    jwtSecret: 'database-integration-test-signing-secret-32-bytes',
    jwtIssuer: 'otm-gym-db-test',
    jwtAudience: 'otm-gym-db-test-client',
    accessTokenLifetime: '15m',
    refreshTokenLifetimeSeconds: 604800,
    refreshCookie: {}
  };
}

async function createAuthenticationFixture() {
  const trainerRole = (await queryRows(
    'SELECT role_id FROM roles WHERE name = :name',
    { name: 'Trainer' }
  ))[0];
  const password = 'database-test-password';
  const userId = await insertUser({
    roleId: trainerRole.role_id,
    email: nextEmail(),
    passwordHash: await hashPassword(password)
  });
  temporaryRecords.additionalUserIds.push(userId);
  const email = (await queryRows(
    'SELECT email FROM users WHERE user_id = :userId',
    { userId }
  ))[0].email;
  const authConfig = createAuthenticationConfig();
  const loginResult = await login(
    { email, password },
    { models: databaseModels, authConfig }
  );

  return { authConfig, loginResult, userId };
}

function createDeferred() {
  let resolve;
  const promise = new Promise((nextResolve) => { resolve = nextResolve; });
  return { promise, resolve };
}

async function expectRejected(operation) {
  await assert.rejects(operation);
}

async function expectRejectedInsert(sql, replacements, trackedIds, trackSuccessfulInsert) {
  let insertionResult;
  try {
    insertionResult = await sequelize.query(sql, { replacements });
  } catch (error) {
    const code = error.original?.code ?? error.parent?.code;
    const expectedConstraintCodes = new Set([
      'ER_BAD_NULL_ERROR',
      'ER_CHECK_CONSTRAINT_VIOLATED',
      'ER_DATA_TOO_LONG',
      'ER_DUP_ENTRY',
      'ER_NO_REFERENCED_ROW_2',
      'ER_TRUNCATED_WRONG_VALUE',
      'ER_WARN_DATA_OUT_OF_RANGE'
    ]);
    if (!expectedConstraintCodes.has(code)) throw error;
    return;
  }

  const [result, metadata] = insertionResult;
  trackSuccessfulInsert?.();
  trackedIds.push(getInsertId(result, metadata));
  assert.fail('Expected INSERT to be rejected, but it succeeded.');
}

async function expectRejectedCreate(operation, primaryKey, trackedIds) {
  const creation = operation.then((record) => {
    trackedIds.push(record.get(primaryKey));
  });
  await expectRejected(creation);
}

function getInsertId(result, metadata) {
  const candidates = [
    result?.insertId,
    metadata?.insertId,
    Array.isArray(result) ? result[0] : undefined,
    Array.isArray(metadata) ? metadata[0] : undefined,
    result,
    metadata
  ];

  for (const candidate of candidates) {
    const value = candidate && typeof candidate === 'object'
      ? candidate.insertId
      : candidate;

    if (typeof value === 'string' && /^\d+$/.test(value)) {
      const exactId = BigInt(value);
      if (exactId > 0n) return exactId.toString();
    } else if (typeof value === 'bigint' && value > 0n) {
      return value.toString();
    } else if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
      return String(value);
    }
  }

  throw new Error('Expected an exact positive integer auto-increment insert ID.');
}

function getSafeInsertId(result, metadata) {
  const exactId = getInsertId(result, metadata);
  const numericId = Number(exactId);
  if (!Number.isSafeInteger(numericId)) {
    throw new Error('Expected an auto-increment ID within the JavaScript safe integer range.');
  }
  return numericId;
}

async function deleteTrackedRowsInOrder(rows, cleanupDescription) {
  await assertTestDatabase();
  const failures = [];

  for (const [table, primaryKey, trackedIds, fallbackSelectors = []] of rows) {
    const ids = Array.isArray(trackedIds) ? trackedIds : [trackedIds];
    for (const id of ids) {
      if (id === null || id === undefined) continue;
      try {
        await sequelize.query(
          `DELETE FROM \`${table}\` WHERE \`${primaryKey}\` = :id`,
          { replacements: { id } }
        );
      } catch (error) {
        failures.push(error);
      }
    }

    for (const selector of fallbackSelectors) {
      const entries = Object.entries(selector);
      const replacements = {};
      const predicates = entries.map(([column, value], index) => {
        const key = `value${index}`;
        replacements[key] = value;
        return `\`${column}\` = :${key}`;
      });

      try {
        await sequelize.query(
          `DELETE FROM \`${table}\` WHERE ${predicates.join(' AND ')}`,
          { replacements }
        );
      } catch (error) {
        failures.push(error);
      }
    }
  }

  if (failures.length > 0) {
    throw new AggregateError(failures, cleanupDescription);
  }
}

async function insertUser({ roleId, email, status = 'Active', passwordHash = 'database-integration-test-password-hash' }) {
  const [result, metadata] = await sequelize.query(
    `INSERT INTO users (role_id, email, password_hash, status)
     VALUES (:roleId, :email, :passwordHash, :status)`,
    {
      replacements: {
        roleId,
        email,
        passwordHash,
        status
      }
    }
  );

  temporaryRecords.userEmails.push(email);
  return getSafeInsertId(result, metadata);
}

async function insertStaff({
  userId = null,
  status = 'Active',
  fullName,
  phone = null,
  contactEmail = null,
  salaryType = null,
  baseSalary = null,
  image = null
}) {
  const [result, metadata] = await sequelize.query(
    `INSERT INTO staff (user_id, full_name, phone, contact_email, status, salary_type, base_salary, image)
     VALUES (:userId, :fullName, :phone, :contactEmail, :status, :salaryType, :baseSalary, :image)`,
    {
      replacements: { userId, fullName, phone, contactEmail, status, salaryType, baseSalary, image }
    }
  );

  temporaryRecords.staffNames.push(fullName);
  const staffId = getSafeInsertId(result, metadata);
  temporaryRecords.staffIds.push(staffId);
  return staffId;
}

async function insertSession({ userId, tokenHash, tokenFamily, replacementId = null }) {
  const [result, metadata] = await sequelize.query(
    `INSERT INTO auth_sessions
      (user_id, token_hash, token_family, expires_at, replaced_by_session_id)
     VALUES
      (:userId, :tokenHash, :tokenFamily, DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 1 DAY), :replacementId)`,
    { replacements: { userId, tokenHash, tokenFamily, replacementId } }
  );

  temporaryRecords.sessionTokenHashes.push(tokenHash);
  const sessionId = getInsertId(result, metadata);
  temporaryRecords.sessionIds.push(sessionId);
  return sessionId;
}

async function globalStateFingerprint() {
  const counts = {
    users: Number((await queryRows('SELECT COUNT(*) AS count FROM users'))[0].count),
    roles: Number((await queryRows('SELECT COUNT(*) AS count FROM roles'))[0].count),
    staff: Number((await queryRows('SELECT COUNT(*) AS count FROM staff'))[0].count),
    sessions: Number((await queryRows('SELECT COUNT(*) AS count FROM auth_sessions'))[0].count),
    unrevokedSessions: Number((
      await queryRows('SELECT COUNT(*) AS count FROM auth_sessions WHERE revoked_at IS NULL')
    )[0].count)
  };

  const userRows = await queryRows(
    `SELECT user_id, auth_version, password_hash, status
     FROM users ORDER BY user_id`
  );
  const sessionRows = await queryRows(
    `SELECT session_id, token_hash, token_family, revoked_at
     FROM auth_sessions ORDER BY session_id`
  );

  return {
    ...counts,
    accounts: userRows.map((row) =>
      [row.user_id, row.auth_version, row.password_hash, row.status].join(':')),
    sessionRows: sessionRows.map((row) => [
      row.session_id,
      row.token_hash,
      row.token_family,
      row.revoked_at === null ? 'unrevoked' : new Date(row.revoked_at).toISOString()
    ].join(':'))
  };
}

async function cleanupTemporaryRecords() {
  await assertTestDatabase();
  const tables = await tableNames();

  if (!['auth_sessions', 'staff', 'users'].every((name) => tables.includes(name))) {
    return;
  }

  const userIds = [temporaryRecords.userId, ...temporaryRecords.additionalUserIds]
    .filter(Boolean);

  for (const userId of userIds) {
    await sequelize.query('DELETE FROM auth_sessions WHERE user_id = :userId', {
      replacements: { userId }
    });
    await sequelize.query('DELETE FROM staff WHERE user_id = :userId', {
      replacements: { userId }
    });
  }

  for (const tokenHash of temporaryRecords.sessionTokenHashes) {
    await sequelize.query('DELETE FROM auth_sessions WHERE token_hash = :tokenHash', {
      replacements: { tokenHash }
    });
  }

  for (const staffId of temporaryRecords.staffIds) {
    await sequelize.query('DELETE FROM staff WHERE staff_id = :staffId', {
      replacements: { staffId }
    });
  }

  for (const fullName of temporaryRecords.staffNames) {
    await sequelize.query('DELETE FROM staff WHERE full_name = :fullName', {
      replacements: { fullName }
    });
  }

  for (const userId of userIds) {
    await sequelize.query('DELETE FROM users WHERE user_id = :userId', {
      replacements: { userId }
    });
  }

  for (const email of temporaryRecords.userEmails) {
    await sequelize.query('DELETE FROM users WHERE email = :email', {
      replacements: { email }
    });
  }
}

test('database migrations and constraints', { timeout: 60000 }, async (t) => {
  await sequelize.authenticate();
  let preflightPassed = false;

  try {
    await assertTestDatabase();
    await assertTestDatabaseCollation();

    assert.equal(
      testConfig.database,
      'otm_gym_test',
      'Database integration requires the dedicated OTM test database'
    );

    const existingTables = await tableNames();

    const allowedTables = new Set([
      ...Object.values(expectedModelTables),
      'pending_registrations',
      'SequelizeMeta',
      'SequelizeData'
    ]);

    for (const table of existingTables) {
      assert.ok(
        allowedTables.has(table),
        `Unexpected table in test database: ${table}`
      );

      if (['SequelizeMeta', 'SequelizeData'].includes(table)) {
        continue;
      }

      const count = await sequelize
        .getQueryInterface()
        .rawSelect(table, {
          attributes: [
            [Sequelize.fn('COUNT', Sequelize.literal('*')), 'count']
          ]
        }, 'count');

      const allowedCount = {
        roles: 4,
        membership_settings: 1
      }[table] ?? 0;

      assert.ok(
        Number(count) <= allowedCount,
        `Unexpected existing records in ${table}`
      );
    }

    preflightPassed = true;

    await assertTestDatabase();
    runCli('db:migrate', '--env', 'test');

    await t.test('applies all migrations to the test database', async () => {
      const migrations = await queryRows('SELECT name FROM SequelizeMeta ORDER BY name');
      assert.deepEqual(migrations.map((migration) => migration.name), migrationNames);
      const tables = await tableNames();
      assert.deepEqual(
        expectedSchemaTables.every((name) => tables.includes(name)),
        true
      );
    });

    await t.test('uses the project UTF-8 collation while retaining binary token columns', async () => {
      await assertApplicationCollations();
    });

    await t.test('creates the approved foundation table definitions and named constraints', async () => {
      await assertFoundationSchema();
    });

    await t.test('creates the remaining approved ERD table definitions and key constraints', async () => {
      await assertRemainingSchema();
    });

    const tablesBeforeRepeatedMigration = await tableNames();
    await assertTestDatabase();
    runCli('db:migrate', '--env', 'test');

    await t.test('preserves migration history and table inventory when db:migrate runs repeatedly', async () => {
      const migrations = await queryRows('SELECT name FROM SequelizeMeta ORDER BY name');
      assert.deepEqual(migrations.map((migration) => migration.name), migrationNames);
      const tables = await tableNames();
      assert.deepEqual(tables, tablesBeforeRepeatedMigration, 'repeated db:migrate must not change the table inventory');
      assert.deepEqual(
        expectedSchemaTables.every((name) => tables.includes(name)),
        true
      );
    });

    await t.test('creates all Staff columns with nullable compensation and image fields', async () => {
      const columns = await queryRows(
        `SELECT column_name, column_type, is_nullable
         FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'staff'
         ORDER BY ordinal_position`
      );
      assert.deepEqual(columns, [
        { COLUMN_NAME: 'staff_id', COLUMN_TYPE: 'int unsigned', IS_NULLABLE: 'NO' },
        { COLUMN_NAME: 'user_id', COLUMN_TYPE: 'int unsigned', IS_NULLABLE: 'YES' },
        { COLUMN_NAME: 'full_name', COLUMN_TYPE: 'varchar(150)', IS_NULLABLE: 'NO' },
        { COLUMN_NAME: 'phone', COLUMN_TYPE: 'varchar(30)', IS_NULLABLE: 'YES' },
        { COLUMN_NAME: 'contact_email', COLUMN_TYPE: 'varchar(254)', IS_NULLABLE: 'YES' },
        { COLUMN_NAME: 'position', COLUMN_TYPE: 'varchar(100)', IS_NULLABLE: 'YES' },
        { COLUMN_NAME: 'hire_date', COLUMN_TYPE: 'date', IS_NULLABLE: 'YES' },
        { COLUMN_NAME: 'salary_type', COLUMN_TYPE: "enum('monthly','daily','hourly')", IS_NULLABLE: 'YES' },
        { COLUMN_NAME: 'base_salary', COLUMN_TYPE: 'decimal(12,2)', IS_NULLABLE: 'YES' },
        { COLUMN_NAME: 'image', COLUMN_TYPE: 'varchar(255)', IS_NULLABLE: 'YES' },
        { COLUMN_NAME: 'status', COLUMN_TYPE: 'varchar(20)', IS_NULLABLE: 'NO' },
        { COLUMN_NAME: 'created_at', COLUMN_TYPE: 'datetime(3)', IS_NULLABLE: 'NO' },
        { COLUMN_NAME: 'updated_at', COLUMN_TYPE: 'datetime(3)', IS_NULLABLE: 'NO' }
      ]);
    });

    await assertTestDatabase();
    runCli('db:seed:all', '--env', 'test');

    await t.test('initializes system roles without duplicates', async () => {
      const roles = await queryRows(
        'SELECT name FROM roles WHERE name IN (:systemRoles) ORDER BY name',
        { systemRoles }
      );
      assert.deepEqual(roles.map((role) => role.name), [...systemRoles].sort());

      const roleSeeder = require('../src/database/seeders/20261202000004-initialize-system-roles');
      await roleSeeder.up(sequelize.getQueryInterface());

      const counts = await queryRows(
        `SELECT name, COUNT(*) AS count
         FROM roles
         WHERE name IN (:systemRoles)
         GROUP BY name`,
        { systemRoles }
      );
      assert.deepEqual(counts.map((role) => Number(role.count)).sort(), [1, 1, 1, 1]);
    });

    await t.test('maps all registered Sequelize models and associations to the migrated schema', async () => {
      assert.deepEqual(
        Object.keys(expectedModelTables).sort(),
        Object.keys(databaseModels).filter((name) => name !== 'sequelize').sort()
      );
      const actualAssociations = Object.entries(databaseModels)
        .filter(([name]) => name !== 'sequelize')
        .flatMap(([sourceName, model]) => Object.values(model.associations).map((association) => [
          sourceName, association.as, association.associationType, association.target.name, association.foreignKey
        ]))
        .sort((left, right) => left.join(':').localeCompare(right.join(':')));
      assert.deepEqual(
        actualAssociations,
        [...expectedAssociations].sort((left, right) => left.join(':').localeCompare(right.join(':'))),
        'association inventory contains no implicit or missing associations'
      );

      // Intentional model/column divergences: the model enforces NOT NULL at the ORM
      // layer while the migration keeps the column nullable (Promotion.benefit_type
      // stays nullable for legacy rows per 20261215010000-reconcile-promotion-columns,
      // and promotions.created_at is a DEFAULT CURRENT_TIMESTAMP timestamp column).
      // Every other attribute must still match the physical nullability exactly.
      const modelRequiredButNullableColumns = ['Promotion.benefit_type', 'Promotion.created_at'];

      for (const [modelName, tableName] of Object.entries(expectedModelTables)) {
        const model = databaseModels[modelName];
        assert.equal(model.getTableName(), tableName, `${modelName} table name`);
        const columns = await queryRows(
          `SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_KEY, EXTRA, COLUMN_DEFAULT
           FROM information_schema.columns
           WHERE table_schema = DATABASE() AND table_name = :tableName`,
          { tableName }
        );
        const columnsByName = new Map(columns.map((column) => [column.COLUMN_NAME, column]));

        for (const [attributeName, attribute] of Object.entries(model.rawAttributes)) {
          const fieldName = attribute.field || attributeName;
          const column = columnsByName.get(fieldName);
          assert.ok(column, `${modelName}.${attributeName} maps to ${tableName}.${fieldName}`);
          if (attribute.allowNull === false) {
            assert.ok(
              column.IS_NULLABLE === 'NO' ||
                modelRequiredButNullableColumns.includes(`${modelName}.${attributeName}`),
              `${modelName}.${attributeName} nullability`
            );
          } else {
            assert.equal(column.IS_NULLABLE, 'YES', `${modelName}.${attributeName} nullability`);
          }
          assert.equal(column.COLUMN_KEY === 'PRI', attribute.primaryKey === true, `${modelName}.${attributeName} primary key`);
          assert.equal(column.EXTRA.includes('auto_increment'), attribute.autoIncrement === true, `${modelName}.${attributeName} auto increment`);
          assertCompatibleColumnType(attribute, column, `${modelName}.${attributeName} physical type`);
          if (attribute.type.key === 'ENUM') {
            const enumValues = [...column.COLUMN_TYPE.matchAll(/'([^']*)'/g)].map((match) => match[1]);
            assert.deepEqual(enumValues, attribute.type.values, `${modelName}.${attributeName} enum values`);
          }
          if (attribute.defaultValue !== undefined && typeof attribute.defaultValue !== 'object') {
            const expectedDefault = attribute.type.key === 'DECIMAL'
              ? normalizeDecimal(
                  attribute.defaultValue,
                  attribute.type.options.precision,
                  attribute.type.options.scale,
                  `${modelName}.${attributeName} model default`
                )
              : attribute.type.key === 'BOOLEAN' && typeof attribute.defaultValue === 'boolean'
                ? String(attribute.defaultValue ? 1 : 0)
                : String(attribute.defaultValue);
            const actualDefault = attribute.type.key === 'DECIMAL'
              ? normalizeDecimal(
                  column.COLUMN_DEFAULT,
                  attribute.type.options.precision,
                  attribute.type.options.scale,
                  `${modelName}.${attributeName} database default`
                )
              : String(column.COLUMN_DEFAULT);
            assert.equal(actualDefault, expectedDefault, `${modelName}.${attributeName} default`);
          }
          if (attribute.defaultValue !== undefined && typeof attribute.defaultValue === 'object') {
            assert.notEqual(column.COLUMN_DEFAULT, null, `${modelName}.${attributeName} database-generated default`);
          }
          if (fieldName === 'updated_at') assert.match(column.EXTRA, /on update/i, `${modelName}.${attributeName} database-managed update`);
        }
      }

      for (const [sourceName, alias, associationType, targetName, foreignKey] of expectedAssociations) {
        const association = databaseModels[sourceName].associations[alias];
        assert.ok(association, `${sourceName}.${alias} association is registered`);
        assert.equal(association.associationType, associationType, `${sourceName}.${alias} cardinality`);
        assert.equal(association.target.name, targetName, `${sourceName}.${alias} target`);
        assert.equal(association.foreignKey, foreignKey, `${sourceName}.${alias} foreign key attribute`);
        assert.ok(association.sourceKey || association.targetKey, `${sourceName}.${alias} has an explicit endpoint key`);

        const foreignKeyModelName = associationType === 'BelongsTo' ? sourceName : targetName;
        const referencedModelName = associationType === 'BelongsTo' ? targetName : sourceName;
        const fieldName = databaseModels[foreignKeyModelName].rawAttributes[foreignKey]?.field || foreignKey;
        const keyRows = await queryRows(
          `SELECT k.REFERENCED_TABLE_NAME, k.REFERENCED_COLUMN_NAME, r.UPDATE_RULE, r.DELETE_RULE
           FROM information_schema.key_column_usage AS k
           JOIN information_schema.referential_constraints AS r
             ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
           WHERE k.table_schema = DATABASE() AND k.table_name = :tableName
             AND k.column_name = :fieldName AND k.referenced_table_name IS NOT NULL`,
          { tableName: expectedModelTables[foreignKeyModelName], fieldName }
        );
        assert.ok(
          keyRows.some((row) => row.REFERENCED_TABLE_NAME === expectedModelTables[referencedModelName]),
          `${sourceName}.${foreignKey} has a migrated foreign key to ${referencedModelName}`
        );
        const keyRow = keyRows.find((row) => row.REFERENCED_TABLE_NAME === expectedModelTables[referencedModelName]);
        const referencedKey = associationType === 'BelongsTo' ? association.targetKey : association.sourceKey;
        const referencedField = databaseModels[referencedModelName].rawAttributes[referencedKey]?.field || referencedKey;
        assert.equal(keyRow.REFERENCED_COLUMN_NAME, referencedField, `${sourceName}.${alias} physical target key`);
        const nullableSelfReference =
          (sourceName === 'AuthSession' && alias === 'replacedBySession') ||
          (sourceName === 'Payment' && ['settledFromPayment', 'settlementPayments'].includes(alias));
        // 20261213163141-update-payments-for-ui declares the settlement self-reference
        // explicitly as onUpdate: 'CASCADE', onDelete: 'SET NULL'; every other migrated
        // foreign key is RESTRICT on update.
        const cascadeUpdateSettlementReference =
          sourceName === 'Payment' && ['settledFromPayment', 'settlementPayments'].includes(alias);
        assert.equal(keyRow.UPDATE_RULE, cascadeUpdateSettlementReference ? 'CASCADE' : 'RESTRICT', `${sourceName}.${alias} update action`);
        assert.equal(keyRow.DELETE_RULE, nullableSelfReference ? 'SET NULL' : 'RESTRICT', `${sourceName}.${alias} delete action`);
      }
    });

    await t.test('performs model CRUD, eager loading, and database-enforced invalid-write checks', async (t) => {
      const m = databaseModels;
      const suffix = `models-${Date.now()}-${nextValue()}`;
      const fixtureIds = {
        equipmentIds: [],
        paymentIds: [],
        recipientIds: []
      };
      t.after(async () => {
        await deleteTrackedRowsInOrder([
          ['notification_recipients', 'notification_recipient_id', fixtureIds.recipientIds],
          ['notifications', 'notification_id', fixtureIds.notificationId],
          ['class_attendance', 'class_attendance_id', fixtureIds.classAttendanceId],
          ['class_bookings', 'booking_id', fixtureIds.bookingId],
          ['payments', 'payment_id', fixtureIds.paymentIds],
          ['staff_reports', 'report_id', fixtureIds.reportId],
          ['expenses', 'expense_id', fixtureIds.expenseId],
          ['staff_work_attendance', 'staff_work_attendance_id', fixtureIds.workAttendanceId],
          ['gym_member_attendances', 'attendance_id', fixtureIds.gymAttendanceId],
          ['gym_classes', 'class_id', fixtureIds.classId],
          ['subscriptions', 'subscription_id', fixtureIds.subscriptionId],
          ['trainers', 'trainer_id', fixtureIds.trainerId],
          ['guests', 'guest_id', fixtureIds.guestId],
          ['members', 'member_id', fixtureIds.memberId],
          ['membership_plans', 'plan_id', fixtureIds.planId],
          ['daily_passes', 'daily_pass_id', fixtureIds.dailyPassId],
          ['promotions', 'promotion_id', fixtureIds.promotionId],
          ['equipment', 'equipment_id', fixtureIds.equipmentIds],
          ['expense_categories', 'category_id', fixtureIds.categoryId],
          ['staff', 'staff_id', fixtureIds.staffId],
          ['users', 'user_id', fixtureIds.userId]
        ], 'Failed to clean up model CRUD fixtures.');
      });

      const role = await m.Role.findOne({ where: { name: 'Trainer' } });
      const user = await m.User.create({ roleId: role.roleId, email: `${suffix}@example.test`, passwordHash: 'x'.repeat(60) });
      fixtureIds.userId = user.userId;
      const staff = await m.Staff.create({ userId: user.userId, fullName: suffix });
      fixtureIds.staffId = staff.staffId;
      const trainer = await m.Trainer.create({ staffId: staff.staffId, specialty: 'Strength', sessionRate: '0.10' });
      fixtureIds.trainerId = trainer.trainerId;
      const member = await m.Member.create({ member_code: `${suffix}-member`, full_name: suffix, phone: '+95900000001' });
      fixtureIds.memberId = member.member_id;
      const guest = await m.Guest.create({ fullName: suffix, phone: '+95900000002', guestType: 'both' });
      fixtureIds.guestId = guest.guestId;
      const plan = await m.MembershipPlan.create({ name: `${suffix}-plan`, duration_months: 1, price: '0.10', currency: 'MMK' });
      fixtureIds.planId = plan.plan_id;
      const dailyPass = await m.DailyPass.create({ tier: 'express', price: '0.29', currency: 'MMK' });
      fixtureIds.dailyPassId = dailyPass.daily_pass_id;
      const promotion = await m.Promotion.create({
        code: `${suffix}-promo`,
        title: suffix,
        benefit_type: 'discount_percent',
        discount_percent: '10.00'
      });
      fixtureIds.promotionId = promotion.promotion_id;
      const equipment = await m.Equipment.create({ name: suffix, quantity: 1, conditionStatus: 'Good' });
      fixtureIds.equipmentIds.push(equipment.equipmentId);
      const category = await m.ExpenseCategory.create({ name: suffix });
      fixtureIds.categoryId = category.categoryId;
      const subscription = await m.Subscription.create({ member_id: member.member_id, plan_id: plan.plan_id, promotion_id: promotion.promotion_id, plan_name_snapshot: `${suffix}-plan`, duration_months_snapshot: 1, base_price_snapshot: '12345678.91', registration_fee_snapshot: '0.09', promo_code_snapshot: `${suffix}-promo`, discount_amount_snapshot: '0.10', final_amount_snapshot: '12345678.90' });
      fixtureIds.subscriptionId = subscription.subscription_id;
      const gymClass = await m.GymClass.create({ trainerId: trainer.trainerId, createdBy: user.userId, name: suffix, startsAt: '2026-12-10 10:00:00.000', endsAt: '2026-12-10 11:00:00.000', capacity: 1 });
      fixtureIds.classId = gymClass.classId;
      const gymAttendance = await m.GymMemberAttendance.create({ memberId: member.member_id, checkedInBy: user.userId, checkInAt: '2026-12-10 09:00:00.000' });
      fixtureIds.gymAttendanceId = gymAttendance.attendanceId;
      const workAttendance = await m.StaffWorkAttendance.create({ staffId: staff.staffId, date: '2026-12-10', scheduledIn: '09:00:00', scheduledOut: '17:00:00', status: 'present', recordedBy: user.userId });
      fixtureIds.workAttendanceId = workAttendance.staffWorkAttendanceId;
      const expense = await m.Expense.create({ categoryId: category.categoryId, recordedBy: user.userId, expenseDate: '2026-12-10', amount: '0.29', description: suffix });
      fixtureIds.expenseId = expense.expenseId;
      const payment = await m.Payment.create({ receipt_no: `${suffix}-receipt`, payment_type: 'membership', member_id: member.member_id, subscription_id: subscription.subscription_id, item_name_snapshot: `${suffix}-plan`, base_amount_snapshot: '12345678.91', promo_code_snapshot: `${suffix}-promo`, discount_amount_snapshot: '0.10', paid_amount_snapshot: '12345678.90', payment_method: 'cash', amount: '12345678.91', currency: 'MMK' });
      fixtureIds.paymentIds.push(payment.payment_id);
      const booking = await m.ClassBooking.create({ classId: gymClass.classId, memberId: member.member_id, bookedBy: user.userId });
      fixtureIds.bookingId = booking.bookingId;
      const report = await m.StaffReport.create({ submittedByUserId: user.userId, reviewedByUserId: user.userId, reportType: 'class_timetable', relatedClassId: gymClass.classId, title: suffix, content: suffix });
      fixtureIds.reportId = report.reportId;
      const attendance = await m.ClassAttendance.create({ attendanceDate: '2026-12-10', classId: gymClass.classId, memberId: member.member_id, bookingId: booking.bookingId, status: 'attended', recordedBy: user.userId });
      fixtureIds.classAttendanceId = attendance.classAttendanceId;
      const notification = await m.Notification.create({ category: 'report', sourceModule: 'test', targetRole: 'Trainer', createdByUserId: user.userId, memberId: member.member_id, subscriptionId: subscription.subscription_id, reportId: report.reportId, relatedClassId: gymClass.classId, type: 'test', title: suffix, message: suffix });
      fixtureIds.notificationId = notification.notificationId;
      const recipient = await m.NotificationRecipient.create({ notificationId: notification.notificationId, recipientUserId: user.userId });
      fixtureIds.recipientIds.push(recipient.notificationRecipientId);

      await member.update({ full_name: `${suffix}-updated` });
      assert.equal((await m.Member.findByPk(member.member_id)).full_name, `${suffix}-updated`);
      const modelUpdates = [
        [guest, { fullName: `${suffix}-guest-updated` }], [plan, { tier: 'updated' }], [dailyPass, { currency: 'USD' }],
        [promotion, { title: `${suffix}-promotion-updated` }], [equipment, { notes: 'updated' }], [category, { status: 'Inactive' }],
        [trainer, { specialty: 'Updated' }], [subscription, { bonus_days: 1 }], [gymClass, { location: 'Studio A' }],
        [gymAttendance, { checkOutAt: '2026-12-10 10:00:00.000' }], [workAttendance, { notes: 'updated' }],
        [expense, { description: `${suffix}-expense-updated` }], [payment, { reference_id: 'updated' }],
        [booking, { status: 'cancelled', cancelledBy: user.userId }], [report, { title: `${suffix}-report-updated` }],
        [attendance, { status: 'missed' }], [notification, { title: `${suffix}-notification-updated` }], [recipient, { status: 'read' }]
      ];
      for (const [record, values] of modelUpdates) {
        await record.update(values);
        await record.reload();
        for (const [attribute, value] of Object.entries(values)) {
          const actual = record.get(attribute);
          if (actual instanceof Date) assert.ok(!Number.isNaN(actual.getTime()), `${record.constructor.name}.${attribute} persisted as a date`);
          else assert.equal(actual, value, `${record.constructor.name}.${attribute} persisted`);
        }
      }
      for (const record of [member, guest, plan, dailyPass, promotion, equipment, category, trainer, subscription, gymClass, gymAttendance, workAttendance, expense, payment, booking, report, attendance, notification, recipient]) assert.ok(record.get(record.constructor.primaryKeyAttribute) !== undefined);
      const loaded = await m.Notification.findByPk(notification.notificationId, { include: [{ model: m.Member, as: 'member' }, { model: m.Subscription, as: 'subscription', include: [{ model: m.MembershipPlan, as: 'membershipPlan' }, { model: m.Payment, as: 'payments' }] }, { model: m.StaffReport, as: 'staffReport', include: [{ model: m.GymClass, as: 'relatedGymClass', include: [{ model: m.Trainer, as: 'trainer', include: [{ model: m.Staff, as: 'staff' }] }, { model: m.ClassBooking, as: 'classBookings', include: [{ model: m.ClassAttendance, as: 'classAttendance' }] }] }] }, { model: m.NotificationRecipient, as: 'recipients', include: [{ model: m.User, as: 'recipientUser' }] }] });
      assert.equal(loaded.member.member_id, String(member.member_id));
      assert.equal(loaded.subscription.membershipPlan.plan_id, String(plan.plan_id));
      assert.equal(loaded.staffReport.relatedGymClass.trainer.staff.staffId, staff.staffId);
      assert.equal(loaded.recipients[0].recipientUser.userId, user.userId);
      assert.equal((await m.GymMemberAttendance.findByPk(gymAttendance.attendanceId, { include: [{ model: m.User, as: 'checkedInByUser' }] })).checkedInByUser.userId, user.userId);
      assert.equal((await m.StaffWorkAttendance.findByPk(workAttendance.staffWorkAttendanceId, { include: [{ model: m.Staff, as: 'staff' }] })).staff.staffId, staff.staffId);
      assert.equal((await m.Expense.findByPk(expense.expenseId, { include: [{ model: m.ExpenseCategory, as: 'expenseCategory' }] })).expenseCategory.categoryId, String(category.categoryId));
      assert.equal((await m.Promotion.findByPk(promotion.promotion_id, { include: [{ model: m.Subscription, as: 'subscriptions' }] })).subscriptions.length, 1);
      assert.equal((await m.Guest.findByPk(guest.guestId, { include: [{ model: m.ClassAttendance, as: 'classAttendances' }, { model: m.Payment, as: 'payments' }] })).classAttendances.length, 0);
      assert.equal((await m.DailyPass.findByPk(dailyPass.daily_pass_id, { include: [{ model: m.Payment, as: 'payments' }] })).payments.length, 0);
      assert.equal((await m.Subscription.findByPk(subscription.subscription_id)).base_price_snapshot, '12345678.91');
      assert.equal((await m.Payment.findByPk(payment.payment_id)).paid_amount_snapshot, '12345678.90');
      assert.equal((await m.Member.findByPk(member.member_id, { include: [{ model: m.GymMemberAttendance, as: 'gymMemberAttendances' }, { model: m.ClassAttendance, as: 'classAttendances' }, { model: m.Notification, as: 'notifications' }] })).notifications.length, 1);
      await expectRejectedCreate(
        m.NotificationRecipient.create({ notificationId: notification.notificationId, recipientUserId: user.userId }),
        m.NotificationRecipient.primaryKeyAttribute,
        fixtureIds.recipientIds
      );
      await expectRejectedCreate(
        m.Payment.create({ receipt_no: `${suffix}-bad-fk`, payment_type: 'daily', member_id: '18446744073709551614', payment_method: 'cash', amount: '0.10', currency: 'MMK' }),
        m.Payment.primaryKeyAttribute,
        fixtureIds.paymentIds
      );
      await expectRejectedCreate(
        m.Equipment.create({ name: `${suffix}-bad`, quantity: -1, conditionStatus: 'Good' }),
        m.Equipment.primaryKeyAttribute,
        fixtureIds.equipmentIds
      );

      for (const [model, where] of [[m.NotificationRecipient, { notificationRecipientId: recipient.notificationRecipientId }], [m.Notification, { notificationId: notification.notificationId }], [m.ClassAttendance, { classAttendanceId: attendance.classAttendanceId }], [m.StaffReport, { reportId: report.reportId }], [m.ClassBooking, { bookingId: booking.bookingId }], [m.Payment, { payment_id: payment.payment_id }], [m.Expense, { expenseId: expense.expenseId }], [m.StaffWorkAttendance, { staffWorkAttendanceId: workAttendance.staffWorkAttendanceId }], [m.GymMemberAttendance, { attendanceId: gymAttendance.attendanceId }], [m.GymClass, { classId: gymClass.classId }], [m.Subscription, { subscription_id: subscription.subscription_id }], [m.Equipment, { equipmentId: equipment.equipmentId }], [m.Trainer, { trainerId: trainer.trainerId }], [m.ExpenseCategory, { categoryId: category.categoryId }], [m.DailyPass, { daily_pass_id: dailyPass.daily_pass_id }], [m.Promotion, { promotion_id: promotion.promotion_id }], [m.MembershipPlan, { plan_id: plan.plan_id }], [m.Guest, { guestId: guest.guestId }], [m.Member, { member_id: member.member_id }], [m.Staff, { staffId: staff.staffId }], [m.User, { userId: user.userId }]]) {
        const primaryKey = model.primaryKeyAttribute;
        const primaryKeyValue = where[primaryKey];
        await model.destroy({ where });
        assert.equal(await model.findByPk(primaryKeyValue), null, `${model.name} deletion persisted`);
      }
    });

    await t.test('enforces foundation defaults, unique keys, checks, and the trainer one-to-one foreign key', async () => {
      const suffix = `foundation-${Date.now()}-${nextValue()}`;
      const memberCode = `m${Date.now()}${nextValue()}`;
      const guestPhone = `+95${nextValue().toString().padStart(8, '0')}`;
      const promotionCode = `${suffix}-promo`;
      const categoryName = `${suffix}-category`;
      const fixtureIds = {
        memberIds: [],
        guestIds: [],
        membershipPlanIds: [],
        dailyPassIds: [],
        promotionIds: [],
        equipmentIds: [],
        categoryIds: [],
        staffIds: [],
        trainerIds: []
      };
      const fixtureFallbacks = {
        members: [],
        guests: [],
        membership_plans: [],
        daily_passes: [],
        promotions: [],
        equipment: [],
        expense_categories: [],
        staff: [],
        trainers: []
      };
      const trackFixture = (table, selector) => fixtureFallbacks[table].push(selector);
      let staffId;

      try {
        const [memberResult, memberMetadata] = await sequelize.query(
          'INSERT INTO members (member_code, full_name, phone) VALUES (:memberCode, :fullName, :phone)',
          { replacements: { memberCode, fullName: 'Foundation Member', phone: `+959${nextValue()}` } }
        );
        trackFixture('members', { member_code: memberCode });
        fixtureIds.memberIds.push(getInsertId(memberResult, memberMetadata));
        const memberId = fixtureIds.memberIds[0];
        const duplicateCode = `d${Date.now()}${nextValue()}`;
        await expectRejectedInsert(
          `INSERT INTO members (member_id, member_code, full_name, phone)
           VALUES (:memberId, :duplicateCode, :fullName, :phone)`,
          {
            memberId,
            duplicateCode,
            fullName: 'Duplicate Primary Key',
            phone: `+959${nextValue()}`
          },
          fixtureIds.memberIds,
          () => trackFixture('members', { member_code: duplicateCode })
        );
        const duplicateMemberCode = memberCode;
        await expectRejectedInsert(
          'INSERT INTO members (member_code, full_name, phone) VALUES (:memberCode, :fullName, :phone)',
          { memberCode: duplicateMemberCode, fullName: 'Duplicate Member', phone: `+959${nextValue()}` },
          fixtureIds.memberIds,
          () => trackFixture('members', { member_code: duplicateMemberCode })
        );

        const firstGuestName = 'Foundation Guest';
        const [firstGuestResult, firstGuestMetadata] = await sequelize.query(
          'INSERT INTO guests (full_name, phone, guest_type) VALUES (:fullName, :phone, :guestType)',
          { replacements: { fullName: firstGuestName, phone: guestPhone, guestType: 'both' } }
        );
        trackFixture('guests', { full_name: firstGuestName, phone: guestPhone });
        fixtureIds.guestIds.push(getInsertId(firstGuestResult, firstGuestMetadata));
        const secondGuestName = 'Different Foundation Guest';
        const [secondGuestResult, secondGuestMetadata] = await sequelize.query(
          'INSERT INTO guests (full_name, phone, guest_type) VALUES (:fullName, :phone, :guestType)',
          { replacements: { fullName: secondGuestName, phone: guestPhone, guestType: 'class' } }
        );
        trackFixture('guests', { full_name: secondGuestName, phone: guestPhone });
        fixtureIds.guestIds.push(getInsertId(secondGuestResult, secondGuestMetadata));
        const sharedPhoneGuests = await queryRows(
          'SELECT guest_id, full_name FROM guests WHERE phone = :phone ORDER BY guest_id',
          { phone: guestPhone }
        );
        assert.deepEqual(sharedPhoneGuests.map((guest) => guest.full_name), [
          'Foundation Guest',
          'Different Foundation Guest'
        ]);
        await expectRejectedInsert(
          'INSERT INTO guests (full_name, phone, guest_type) VALUES (:fullName, :phone, :guestType)',
          { fullName: firstGuestName, phone: guestPhone, guestType: 'class' },
          fixtureIds.guestIds,
          () => trackFixture('guests', { full_name: firstGuestName, phone: guestPhone })
        );

        const planName = `${suffix}-plan`;
        const [planResult, planMetadata] = await sequelize.query(
          `INSERT INTO membership_plans (name, duration_months, price, currency)
           VALUES (:name, :durationMonths, :price, :currency)`,
          { replacements: { name: planName, durationMonths: 1, price: '100.00', currency: 'MMK' } }
        );
        trackFixture('membership_plans', { name: planName });
        fixtureIds.membershipPlanIds.push(getInsertId(planResult, planMetadata));
        const invalidPlanName = `${suffix}-invalid-plan`;
        await expectRejectedInsert(
          `INSERT INTO membership_plans (name, duration_months, price, currency)
           VALUES (:name, :durationMonths, :price, :currency)`,
          { name: invalidPlanName, durationMonths: 0, price: '100.00', currency: 'MMK' },
          fixtureIds.membershipPlanIds,
          () => trackFixture('membership_plans', { name: invalidPlanName })
        );

        const dailyPassKey = { tier: 'express', price: '25.00', currency: 'MMK' };
        const [dailyPassResult, dailyPassMetadata] = await sequelize.query(
          'INSERT INTO daily_passes (tier, price, currency) VALUES (:tier, :price, :currency)',
          { replacements: dailyPassKey }
        );
        trackFixture('daily_passes', dailyPassKey);
        fixtureIds.dailyPassIds.push(getInsertId(dailyPassResult, dailyPassMetadata));
        await expectRejectedInsert(
          'INSERT INTO daily_passes (tier, price, currency) VALUES (:tier, :price, :currency)',
          { tier: 'express', price: '25.00', currency: 'MMK' },
          fixtureIds.dailyPassIds,
          () => trackFixture('daily_passes', dailyPassKey)
        );
        await expectRejectedInsert(
          'INSERT INTO daily_passes (tier, price, currency) VALUES (:tier, :price, :currency)',
          { tier: 'standard', price: '-1.00', currency: 'MMK' },
          fixtureIds.dailyPassIds,
          () => trackFixture('daily_passes', { tier: 'standard', price: '-1.00', currency: 'MMK' })
        );

        const [promotionResult, promotionMetadata] = await sequelize.query(
          'INSERT INTO promotions (code, title, max_uses) VALUES (:code, :title, :maxUses)',
          { replacements: { code: promotionCode, title: 'Foundation Promotion', maxUses: 2 } }
        );
        trackFixture('promotions', { code: promotionCode });
        fixtureIds.promotionIds.push(getInsertId(promotionResult, promotionMetadata));
        const invalidDateCode = `${suffix}-dates`;
        await expectRejectedInsert(
          `INSERT INTO promotions (code, title, start_date, end_date)
           VALUES (:code, :title, :startDate, :endDate)`,
          { code: invalidDateCode, title: 'Invalid Dates', startDate: '2026-12-02', endDate: '2026-12-01' },
          fixtureIds.promotionIds,
          () => trackFixture('promotions', { code: invalidDateCode })
        );
        const invalidUsesCode = `${suffix}-uses`;
        await expectRejectedInsert(
          'INSERT INTO promotions (code, title, max_uses, used_count) VALUES (:code, :title, :maxUses, :usedCount)',
          { code: invalidUsesCode, title: 'Invalid Uses', maxUses: 1, usedCount: 2 },
          fixtureIds.promotionIds,
          () => trackFixture('promotions', { code: invalidUsesCode })
        );
        for (const [sql, replacements] of [
          ['INSERT INTO promotions (code, title) VALUES (:code, :title)', { code: `${suffix}-legacy`, title: 'Legacy' }],
          ["INSERT INTO promotions (code, title, benefit_type, discount_percent) VALUES (:code, :title, 'discount_percent', 10.00)", { code: `${suffix}-percent`, title: 'Percent' }],
          ["INSERT INTO promotions (code, title, benefit_type, discount_amount) VALUES (:code, :title, 'discount_amount', 10.00)", { code: `${suffix}-amount`, title: 'Amount' }],
          ["INSERT INTO promotions (code, title, benefit_type, bonus_days) VALUES (:code, :title, 'bonus_days', 1)", { code: `${suffix}-days`, title: 'Days' }]
        ]) {
          const [result, metadata] = await sequelize.query(sql, { replacements });
          trackFixture('promotions', { code: replacements.code });
          fixtureIds.promotionIds.push(getInsertId(result, metadata));
        }
        for (const [code, sql] of [[`${suffix}-legacy-value`, "NULL, 1.00, NULL, NULL"], [`${suffix}-percent-null`, "'discount_percent', NULL, NULL, NULL"], [`${suffix}-amount-zero`, "'discount_amount', NULL, 0.00, NULL"], [`${suffix}-days-extra`, "'bonus_days', 1.00, NULL, 1"]]) {
          await expectRejectedInsert(
            `INSERT INTO promotions (code, title, benefit_type, discount_percent, discount_amount, bonus_days) VALUES (:code, 'Invalid', ${sql})`,
            { code },
            fixtureIds.promotionIds,
            () => trackFixture('promotions', { code })
          );
        }

        const equipmentName = `${suffix}-equipment`;
        const [equipmentResult, equipmentMetadata] = await sequelize.query(
          `INSERT INTO equipment (name, quantity, condition_status, last_maintenance_on, next_maintenance_on)
           VALUES (:name, :quantity, :conditionStatus, :lastMaintenanceOn, :nextMaintenanceOn)`,
          {
            replacements: {
              name: equipmentName, quantity: 1, conditionStatus: 'Good',
              lastMaintenanceOn: '2026-12-01', nextMaintenanceOn: '2026-12-02'
            }
          }
        );
        trackFixture('equipment', { name: equipmentName });
        fixtureIds.equipmentIds.push(getInsertId(equipmentResult, equipmentMetadata));
        const invalidEquipmentName = `${suffix}-invalid-equipment`;
        await expectRejectedInsert(
          `INSERT INTO equipment (name, quantity, condition_status, last_maintenance_on, next_maintenance_on)
           VALUES (:name, :quantity, :conditionStatus, :lastMaintenanceOn, :nextMaintenanceOn)`,
          {
            name: invalidEquipmentName, quantity: 1, conditionStatus: 'Good',
            lastMaintenanceOn: '2026-12-02', nextMaintenanceOn: '2026-12-01'
          },
          fixtureIds.equipmentIds,
          () => trackFixture('equipment', { name: invalidEquipmentName })
        );

        const invalidCategoryName = categoryName;
        const [categoryResult, categoryMetadata] = await sequelize.query('INSERT INTO expense_categories (name) VALUES (:name)', {
          replacements: { name: categoryName }
        });
        trackFixture('expense_categories', { name: categoryName });
        fixtureIds.categoryIds.push(getInsertId(categoryResult, categoryMetadata));
        await expectRejectedInsert(
          'INSERT INTO expense_categories (name) VALUES (:name)',
          { name: categoryName },
          fixtureIds.categoryIds,
          () => trackFixture('expense_categories', { name: invalidCategoryName })
        );

        const [staffResult, staffMetadata] = await sequelize.query('INSERT INTO staff (full_name) VALUES (:fullName)', {
          replacements: { fullName: `${suffix}-staff` }
        });
        trackFixture('staff', { full_name: `${suffix}-staff` });
        staffId = getInsertId(staffResult, staffMetadata);
        fixtureIds.staffIds.push(staffId);
        const [trainerResult, trainerMetadata] = await sequelize.query('INSERT INTO trainers (staff_id) VALUES (:staffId)', { replacements: { staffId } });
        trackFixture('trainers', { staff_id: staffId });
        fixtureIds.trainerIds.push(getInsertId(trainerResult, trainerMetadata));
        await expectRejectedInsert(
          'INSERT INTO trainers (staff_id) VALUES (:staffId)',
          { staffId },
          fixtureIds.trainerIds,
          () => trackFixture('trainers', { staff_id: staffId })
        );
        await expectRejectedInsert(
          'INSERT INTO trainers (staff_id) VALUES (:staffId)',
          { staffId: 4294967295 },
          fixtureIds.trainerIds,
          () => trackFixture('trainers', { staff_id: 4294967295 })
        );
        await expectRejectedInsert(
          'INSERT INTO trainers (staff_id, session_rate) VALUES (:staffId, :sessionRate)',
          { staffId: 4294967294, sessionRate: '-1.00' },
          fixtureIds.trainerIds,
          () => trackFixture('trainers', { staff_id: 4294967294 })
        );

        const defaults = await queryRows(
          `SELECT
             (SELECT status FROM members WHERE member_code = :memberCode) AS memberStatus,
             (SELECT visit_count FROM guests WHERE guest_id = :guestId) AS guestVisits,
             (SELECT registration_fee FROM membership_plans WHERE name = :planName) AS registrationFee,
             (SELECT announced FROM membership_plans WHERE name = :planName) AS planAnnounced,
             (SELECT status FROM membership_plans WHERE name = :planName) AS planStatus,
             (SELECT announced FROM daily_passes WHERE tier = 'express') AS passAnnounced,
             (SELECT status FROM daily_passes WHERE tier = 'express') AS passStatus,
             (SELECT used_count FROM promotions WHERE code = :promotionCode) AS promotionUses,
             (SELECT status FROM promotions WHERE code = :promotionCode) AS promotionStatus,
             (SELECT status FROM expense_categories WHERE name = :categoryName) AS categoryStatus,
             (SELECT status FROM trainers WHERE staff_id = :staffId) AS trainerStatus`,
          { memberCode, guestId: fixtureIds.guestIds[0], planName: `${suffix}-plan`, promotionCode, categoryName, staffId }
        );
        assert.deepEqual(defaults[0], {
          memberStatus: 'active', guestVisits: 0, registrationFee: '0.00', planAnnounced: 0,
          planStatus: 'inactive', passAnnounced: 0, passStatus: 'inactive', promotionUses: 0,
          promotionStatus: 'inactive', categoryStatus: 'Active', trainerStatus: 'Active'
        });
      } finally {
        await deleteTrackedRowsInOrder([
          ['trainers', 'trainer_id', fixtureIds.trainerIds, fixtureFallbacks.trainers],
          ['staff', 'staff_id', fixtureIds.staffIds, fixtureFallbacks.staff],
          ['equipment', 'equipment_id', fixtureIds.equipmentIds, fixtureFallbacks.equipment],
          ['expense_categories', 'category_id', fixtureIds.categoryIds, fixtureFallbacks.expense_categories],
          ['guests', 'guest_id', fixtureIds.guestIds, fixtureFallbacks.guests],
          ['membership_plans', 'plan_id', fixtureIds.membershipPlanIds, fixtureFallbacks.membership_plans],
          ['daily_passes', 'daily_pass_id', fixtureIds.dailyPassIds, fixtureFallbacks.daily_passes],
          ['promotions', 'promotion_id', fixtureIds.promotionIds, fixtureFallbacks.promotions],
          ['members', 'member_id', fixtureIds.memberIds, fixtureFallbacks.members]
        ], 'Failed to clean up foundation fixtures.');
      }
    });

    const adminRole = (await queryRows(
      'SELECT role_id FROM roles WHERE name = :name',
      { name: 'Admin' }
    ))[0];
    let compensationStaffId;

    await t.test('enforces DB-002B relationships, nullable unique values, composite keys, and checks', async () => {
      const suffix = `b${Date.now()}${nextValue()}`;
      const email = `${suffix}@example.test`;
      let userId;
      const ids = {};
      try {
        await sequelize.query(
          'INSERT INTO users (role_id, email, password_hash) VALUES (:roleId, :email, :passwordHash)',
          { replacements: { roleId: adminRole.role_id, email, passwordHash: 'database-test-password-hash' } }
        );
        userId = (await queryRows('SELECT user_id FROM users WHERE email = :email', { email }))[0].user_id;
        await sequelize.query('INSERT INTO staff (user_id, full_name) VALUES (:userId, :fullName)', { replacements: { userId, fullName: suffix } });
        const staffId = (await queryRows('SELECT staff_id FROM staff WHERE user_id = :userId', { userId }))[0].staff_id;
        await sequelize.query('INSERT INTO trainers (staff_id) VALUES (:staffId)', { replacements: { staffId } });
        const trainerId = (await queryRows('SELECT trainer_id FROM trainers WHERE staff_id = :staffId', { staffId }))[0].trainer_id;
        await sequelize.query('INSERT INTO members (member_code, full_name, phone) VALUES (:code, :name, :phone)', { replacements: { code: suffix, name: suffix, phone: `+959${nextValue()}` } });
        ids.memberId = (await queryRows('SELECT member_id FROM members WHERE member_code = :code', { code: suffix }))[0].member_id;
        await sequelize.query('INSERT INTO guests (full_name, guest_type) VALUES (:name, :type)', { replacements: { name: suffix, type: 'class' } });
        ids.guestId = (await queryRows('SELECT guest_id FROM guests WHERE full_name = :name', { name: suffix }))[0].guest_id;
        await sequelize.query('INSERT INTO membership_plans (name, duration_months, price, currency) VALUES (:name, 1, 1.00, :currency)', { replacements: { name: suffix, currency: 'MMK' } });
        ids.planId = (await queryRows('SELECT plan_id FROM membership_plans WHERE name = :name', { name: suffix }))[0].plan_id;
        await sequelize.query('INSERT INTO promotions (code, title) VALUES (:code, :title)', { replacements: { code: suffix, title: suffix } });
        ids.promotionId = (await queryRows('SELECT promotion_id FROM promotions WHERE code = :code', { code: suffix }))[0].promotion_id;
        await sequelize.query('INSERT INTO daily_passes (tier, price, currency) VALUES (:tier, 1.00, :currency)', { replacements: { tier: 'premium', currency: 'MMK' } });
        ids.dailyPassId = (await queryRows("SELECT daily_pass_id FROM daily_passes WHERE tier = 'premium'"))[0].daily_pass_id;
        await sequelize.query('INSERT INTO expense_categories (name) VALUES (:name)', { replacements: { name: suffix } });
        ids.categoryId = (await queryRows('SELECT category_id FROM expense_categories WHERE name = :name', { name: suffix }))[0].category_id;
        await sequelize.query('INSERT INTO subscriptions (member_id, plan_id, promotion_id) VALUES (:memberId, :planId, :promotionId)', { replacements: ids });
        ids.subscriptionId = (await queryRows('SELECT subscription_id FROM subscriptions WHERE member_id = :memberId ORDER BY subscription_id DESC LIMIT 1', ids))[0].subscription_id;
        await sequelize.query('INSERT INTO subscriptions (member_id, plan_id) VALUES (:memberId, :planId)', { replacements: ids });
        await expectRejected(sequelize.query('INSERT INTO subscriptions (member_id, plan_id, start_date, end_date) VALUES (:memberId, :planId, :startDate, :endDate)', { replacements: { ...ids, startDate: '2026-02-02', endDate: '2026-02-01' } }));
        await sequelize.query('INSERT INTO gym_classes (trainer_id, created_by, name, starts_at, ends_at, capacity) VALUES (:trainerId, :userId, :name, :startsAt, :endsAt, 1)', { replacements: { trainerId, userId, name: suffix, startsAt: '2026-02-01 10:00:00.000', endsAt: '2026-02-01 11:00:00.000' } });
        ids.classId = (await queryRows('SELECT class_id FROM gym_classes WHERE name = :name', { name: suffix }))[0].class_id;
        await expectRejected(sequelize.query('INSERT INTO gym_classes (trainer_id, created_by, name, starts_at, ends_at, capacity) VALUES (:trainerId, :userId, :name, :startsAt, :endsAt, 0)', { replacements: { trainerId, userId, name: `${suffix}x`, startsAt: '2026-02-01 10:00:00.000', endsAt: '2026-02-01 11:00:00.000' } }));
        await sequelize.query('INSERT INTO class_bookings (class_id, member_id, booked_by) VALUES (:classId, :memberId, :userId)', { replacements: { ...ids, userId } });
        ids.bookingId = (await queryRows('SELECT booking_id FROM class_bookings WHERE class_id = :classId', ids))[0].booking_id;
        await sequelize.query('INSERT INTO class_attendance (attendance_date, class_id, member_id, booking_id, status, recorded_by) VALUES (:date, :classId, :memberId, :bookingId, :status, :userId)', { replacements: { ...ids, userId, date: '2026-02-01', status: 'attended' } });
        await expectRejected(sequelize.query('INSERT INTO class_attendance (attendance_date, class_id, status, recorded_by) VALUES (:date, :classId, :status, :userId)', { replacements: { ...ids, userId, date: '2026-02-02', status: 'attended' } }));
        await expectRejected(sequelize.query('INSERT INTO class_attendance (attendance_date, class_id, member_id, guest_id, status, recorded_by) VALUES (:date, :classId, :memberId, :guestId, :status, :userId)', { replacements: { ...ids, userId, date: '2026-02-02', status: 'attended' } }));
        await sequelize.query('INSERT INTO expenses (category_id, recorded_by, expense_date, amount, description) VALUES (:categoryId, :userId, :date, 1.00, :description)', { replacements: { ...ids, userId, date: '2026-02-01', description: suffix } });
        await expectRejected(sequelize.query('INSERT INTO expenses (category_id, recorded_by, expense_date, amount, description) VALUES (:categoryId, :userId, :date, 0.00, :description)', { replacements: { ...ids, userId, date: '2026-02-01', description: `${suffix}x` } }));
        await sequelize.query('INSERT INTO payments (receipt_no, payment_type, amount, currency, payment_method) VALUES (:receiptNo, :type, 0.00, :currency, :method)', { replacements: { receiptNo: suffix, type: 'daily', currency: 'MMK', method: 'cash' } });
        await expectRejected(sequelize.query('INSERT INTO payments (receipt_no, payment_type, amount, currency, payment_method, receipt_printed) VALUES (:receiptNo, :type, 1.00, :currency, :method, 2)', { replacements: { receiptNo: `${suffix}x`, type: 'daily', currency: 'MMK', method: 'cash' } }));
        await sequelize.query('INSERT INTO staff_reports (submitted_by_user_id, report_type, title, content) VALUES (:userId, :type, :title, :content)', { replacements: { userId, type: 'general', title: suffix, content: suffix } });
        ids.reportId = (await queryRows('SELECT report_id FROM staff_reports WHERE title = :title', { title: suffix }))[0].report_id;
        await sequelize.query('INSERT INTO notifications (category, source_module, target_role, report_id, type, title, message) VALUES (:category, :sourceModule, :targetRole, :reportId, :type, :title, :message)', { replacements: { ...ids, category: 'report', sourceModule: 'staff_reports', targetRole: 'admin', type: 'report_submitted', title: suffix, message: suffix } });
        ids.notificationId = (await queryRows('SELECT notification_id FROM notifications WHERE title = :title', { title: suffix }))[0].notification_id;
        await sequelize.query('INSERT INTO notification_recipients (notification_id, recipient_user_id) VALUES (:notificationId, :userId)', { replacements: { ...ids, userId } });
        await expectRejected(sequelize.query('INSERT INTO notification_recipients (notification_id, recipient_user_id) VALUES (:notificationId, :userId)', { replacements: { ...ids, userId } }));
      } finally {
        for (const [table, field, value] of [['notification_recipients', 'notification_id', ids.notificationId], ['notifications', 'notification_id', ids.notificationId], ['staff_reports', 'report_id', ids.reportId], ['class_attendance', 'booking_id', ids.bookingId], ['class_bookings', 'booking_id', ids.bookingId], ['gym_classes', 'class_id', ids.classId], ['payments', 'receipt_no', suffix], ['expenses', 'description', suffix], ['subscriptions', 'member_id', ids.memberId], ['daily_passes', 'daily_pass_id', ids.dailyPassId], ['promotions', 'promotion_id', ids.promotionId], ['membership_plans', 'plan_id', ids.planId], ['expense_categories', 'category_id', ids.categoryId], ['guests', 'guest_id', ids.guestId], ['members', 'member_id', ids.memberId]]) if (value !== undefined) await sequelize.query(`DELETE FROM ${table} WHERE ${field} = :value`, { replacements: { value } });
        if (userId) { await sequelize.query('DELETE FROM trainers WHERE staff_id IN (SELECT staff_id FROM staff WHERE user_id = :userId)', { replacements: { userId } }); await sequelize.query('DELETE FROM staff WHERE user_id = :userId', { replacements: { userId } }); await sequelize.query('DELETE FROM users WHERE user_id = :userId', { replacements: { userId } }); }
      }
    });

    await t.test('enforces role and user constraints', async () => {
      await expectRejected(
        sequelize.query('INSERT INTO roles (name) VALUES (:name)', {
          replacements: { name: 'Admin' }
        })
      );

      const email = nextEmail();
      temporaryRecords.userId = await insertUser({
        roleId: adminRole.role_id,
        email
      });

      await expectRejected(insertUser({ roleId: adminRole.role_id, email: email.toUpperCase() }));
      await expectRejected(insertUser({ roleId: 4294967295, email: nextEmail() }));
      await expectRejected(insertUser({ roleId: adminRole.role_id, email: nextEmail(), status: 'Pending' }));
      await expectRejected(insertUser({ roleId: adminRole.role_id, email: nextEmail(), status: 'active' }));
      await expectRejected(
        sequelize.query('DELETE FROM roles WHERE role_id = :roleId', {
          replacements: { roleId: adminRole.role_id }
        })
      );
    });

    await t.test('enforces staff constraints', async () => {
      await insertStaff({ fullName: 'Database Test Staff One' });
      await insertStaff({ fullName: 'Database Test Staff Two' });
      await insertStaff({ userId: temporaryRecords.userId, fullName: 'Database Test Linked Staff' });

      await expectRejected(
        insertStaff({ userId: temporaryRecords.userId, fullName: 'Database Test Duplicate Staff' })
      );
      await expectRejected(
        insertStaff({ userId: 4294967295, fullName: 'Database Test Invalid Staff' })
      );
      await expectRejected(
        insertStaff({ fullName: 'Database Test Invalid Status Staff', status: 'active' })
      );
    });

    await t.test('enforces unique non-null Staff contact information while allowing duplicate names and nulls', async () => {
      await insertStaff({
        fullName: 'Duplicate Name', phone: '09123456789', image: null
      });
      await expectRejected(insertStaff({
        fullName: 'Duplicate Name', phone: '09123456789'
      }));
      await insertStaff({ fullName: 'Duplicate Name' });
      await insertStaff({ fullName: 'Duplicate Name' });

      await insertStaff({
        fullName: 'Contact Email One', image: null
      });
      const firstContactStaffId = temporaryRecords.staffIds.at(-1);
      await sequelize.query(
        'UPDATE staff SET contact_email = :contactEmail WHERE staff_id = :staffId',
        { replacements: { contactEmail: 'contact-duplicate@example.test', staffId: firstContactStaffId } }
      );
      await expectRejected(sequelize.query(
        `INSERT INTO staff (full_name, contact_email, status)
         VALUES (:fullName, :contactEmail, 'Active')`,
        { replacements: { fullName: 'Contact Email Two', contactEmail: 'CONTACT-DUPLICATE@example.test' } }
      ));
      await sequelize.query('UPDATE staff SET status = :status WHERE staff_id = :staffId', {
        replacements: { status: 'Inactive', staffId: firstContactStaffId }
      });
      await expectRejected(sequelize.query(
        `INSERT INTO staff (full_name, contact_email, status)
         VALUES (:fullName, :contactEmail, 'Active')`,
        { replacements: { fullName: 'Contact Email Three', contactEmail: 'contact-duplicate@example.test' } }
      ));
      await sequelize.query('UPDATE staff SET full_name = :fullName WHERE staff_id = :staffId', {
        replacements: { fullName: 'Contact Email One Updated', staffId: firstContactStaffId }
      });
    });

    await t.test('maps Staff contact conflicts, preserves self-updates, and rolls back a new account creation', async () => {
      const firstStaffId = await insertStaff({
        fullName: 'Service Contact One', phone: '09111111111', contactEmail: 'service-one@example.test'
      });
      const secondStaffId = await insertStaff({
        fullName: 'Service Contact Two', phone: '09222222222', contactEmail: 'service-two@example.test'
      });
      const unchanged = await updateStaff(firstStaffId, {
        fullName: 'Service Contact One Updated', phone: '09111111111', contactEmail: 'service-one@example.test',
        position: null, hireDate: null, salaryType: null, baseSalary: null
      }, { models: databaseModels });
      assert.equal(unchanged.phone, '09111111111');

      await assert.rejects(
        () => updateStaff(secondStaffId, {
          fullName: 'Service Contact Two', phone: '09111111111', contactEmail: 'service-two@example.test',
          position: null, hireDate: null, salaryType: null, baseSalary: null
        }, { models: databaseModels }),
        { code: 'STAFF_PHONE_ALREADY_EXISTS' }
      );

      const accountEmail = nextEmail();
      await assert.rejects(
        () => createStaff({
          fullName: 'Rollback Contact Conflict', phone: null, contactEmail: 'service-one@example.test', position: null,
          hireDate: null, salaryType: null, baseSalary: null,
          account: { mode: 'new', email: accountEmail, password: 'database-test-password', role: 'Trainer' }
        }, { models: databaseModels }),
        { code: 'STAFF_CONTACT_EMAIL_ALREADY_EXISTS' }
      );
      assert.deepEqual(await queryRows('SELECT user_id FROM users WHERE email = :email', { email: accountEmail }), []);
    });

    await t.test('allows only one concurrent Staff phone creation and contact update', async () => {
      const connectionA = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const connectionB = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const modelsA = createLifecycleModels(connectionA);
      const modelsB = createLifecycleModels(connectionB);
      for (const models of [modelsA, modelsB]) {
        const findByPk = models.Staff.findByPk.bind(models.Staff);
        models.Staff.findByPk = (staffId, options = {}) => {
          const { include: _include, ...staffOptions } = options;
          return findByPk(staffId, staffOptions);
        };
      }
      try {
        const created = await Promise.allSettled([
          createStaff({ fullName: 'Concurrent Phone One', phone: '09333333333', contactEmail: null, position: null, hireDate: null, salaryType: null, baseSalary: null, account: { mode: 'none' } }, { models: modelsA }),
          createStaff({ fullName: 'Concurrent Phone Two', phone: '09333333333', contactEmail: null, position: null, hireDate: null, salaryType: null, baseSalary: null, account: { mode: 'none' } }, { models: modelsB })
        ]);
        assert.equal(created.filter((result) => result.status === 'fulfilled').length, 1);
        assert.equal(created.filter((result) => result.status === 'rejected')[0].reason.code, 'STAFF_PHONE_ALREADY_EXISTS');
        temporaryRecords.staffIds.push(created.find((result) => result.status === 'fulfilled').value.staffId);

        const firstStaffId = await insertStaff({ fullName: 'Concurrent Update One', contactEmail: 'update-one@example.test' });
        const secondStaffId = await insertStaff({ fullName: 'Concurrent Update Two', contactEmail: 'update-two@example.test' });
        const values = (fullName) => ({ fullName, phone: null, contactEmail: 'shared-update@example.test', position: null, hireDate: null, salaryType: null, baseSalary: null });
        const updated = await Promise.allSettled([
          updateStaff(firstStaffId, values('Concurrent Update One'), { models: modelsA }),
          updateStaff(secondStaffId, values('Concurrent Update Two'), { models: modelsB })
        ]);
        assert.equal(updated.filter((result) => result.status === 'fulfilled').length, 1);
        assert.equal(updated.filter((result) => result.status === 'rejected')[0].reason.code, 'STAFF_CONTACT_EMAIL_ALREADY_EXISTS');
      } finally {
        await Promise.all([connectionA.close(), connectionB.close()]);
      }
    });

    await t.test('enforces staff salary pairs, allowed rates, precision, and non-negative values', async () => {
      compensationStaffId = await insertStaff({
        fullName: 'Database Test Monthly Salary Staff',
        salaryType: 'monthly',
        baseSalary: '12345.67',
        image: 'staff/monthly.png'
      });
      await insertStaff({
        fullName: 'Database Test Daily Salary Staff',
        salaryType: 'daily',
        baseSalary: '250.50'
      });
      await insertStaff({
        fullName: 'Database Test Hourly Salary Staff',
        salaryType: 'hourly',
        baseSalary: '15.75'
      });

      const stored = (await queryRows(
        'SELECT salary_type, base_salary, image FROM staff WHERE staff_id = :staffId',
        { staffId: compensationStaffId }
      ))[0];
      assert.deepEqual(stored, {
        salary_type: 'monthly',
        base_salary: '12345.67',
        image: 'staff/monthly.png'
      });

      await expectRejected(insertStaff({
        fullName: 'Database Test Negative Salary Staff',
        salaryType: 'daily',
        baseSalary: '-1.00'
      }));
      await expectRejected(insertStaff({
        fullName: 'Database Test Missing Salary Type Staff',
        baseSalary: '1.00'
      }));
      await expectRejected(insertStaff({
        fullName: 'Database Test Missing Base Salary Staff',
        salaryType: 'hourly'
      }));
    });

    await t.test('persists and clears staff salary values through the service without changing image references', async () => {
      const staffId = await insertStaff({
        fullName: 'Database Test Salary Service Staff',
        image: 'staff/existing-image.png'
      });
      const salary = await updateStaff(staffId, {
        fullName: 'Database Test Salary Service Staff',
        phone: null,
        contactEmail: null,
        position: null,
        hireDate: null,
        salaryType: 'hourly',
        baseSalary: '19.50'
      }, { models: databaseModels });
      assert.equal(salary.salaryType, 'hourly');
      assert.equal(salary.baseSalary, '19.50');
      assert.equal(salary.image, 'staff/existing-image.png');

      const cleared = await updateStaff(staffId, {
        fullName: 'Database Test Salary Service Staff',
        phone: null,
        contactEmail: null,
        position: null,
        hireDate: null,
        salaryType: null,
        baseSalary: null
      }, { models: databaseModels });
      assert.equal(cleared.salaryType, null);
      assert.equal(cleared.baseSalary, null);
      assert.equal(cleared.image, 'staff/existing-image.png');

      const persisted = (await queryRows(
        'SELECT salary_type, base_salary, image FROM staff WHERE staff_id = :staffId',
        { staffId }
      ))[0];
      assert.deepEqual(persisted, {
        salary_type: null,
        base_salary: null,
        image: 'staff/existing-image.png'
      });
    });

    await t.test('persists and deletes private Staff image references through MySQL transactions', async () => {
      const storageDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-db-images-'));
      const staffId = await insertStaff({ fullName: 'Database Test Image Staff' });
      const image = await sharp({
        create: { width: 8, height: 8, channels: 3, background: '#336699' }
      }).png().toBuffer();
      try {
        const uploaded = await uploadStaffImage(staffId, { buffer: image }, {
          models: databaseModels, storageDirectory
        });
        assert.match(uploaded.image, /^[0-9a-f-]+\.webp$/i);
        const persisted = (await queryRows(
          'SELECT image FROM staff WHERE staff_id = :staffId', { staffId }
        ))[0];
        assert.equal(persisted.image, uploaded.image);
        await fs.access(path.join(storageDirectory, uploaded.image));

        await deleteStaffImage(staffId, { models: databaseModels, storageDirectory });
        assert.equal((await queryRows(
          'SELECT image FROM staff WHERE staff_id = :staffId', { staffId }
        ))[0].image, null);
        await assert.rejects(() => fs.access(path.join(storageDirectory, uploaded.image)));
      } finally {
        await fs.rm(storageDirectory, { recursive: true, force: true });
      }
    });

    await t.test('serializes concurrent replacements so the final image reference and file stay consistent', async () => {
      const storageDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-db-image-replace-'));
      const staffId = await insertStaff({
        fullName: 'Database Test Concurrent Image Replacement',
        salaryType: 'monthly',
        baseSalary: '12345.67'
      });
      const firstImage = await sharp({
        create: { width: 8, height: 8, channels: 3, background: '#336699' }
      }).png().toBuffer();
      const secondImage = await sharp({
        create: { width: 9, height: 9, channels: 3, background: '#993366' }
      }).png().toBuffer();
      const connectionA = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const connectionB = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const modelsA = createLifecycleModels(connectionA);
      const modelsB = createLifecycleModels(connectionB);
      for (const models of [modelsA, modelsB]) {
        const findByPk = models.Staff.findByPk.bind(models.Staff);
        models.Staff.findByPk = (staffId, options = {}) => {
          const { include: _include, ...staffOptions } = options;
          return findByPk(staffId, staffOptions);
        };
      }
      const firstStaffLocked = createDeferred();
      const allowFirstToCommit = createDeferred();
      const originalFindByPk = modelsA.Staff.findByPk.bind(modelsA.Staff);
      modelsA.Staff.findByPk = async (...arguments_) => {
        const staff = await originalFindByPk(...arguments_);
        if (arguments_[1]?.lock) {
          firstStaffLocked.resolve();
          await allowFirstToCommit.promise;
        }
        return staff;
      };

      try {
        const first = uploadStaffImage(staffId, { buffer: firstImage }, { models: modelsA, storageDirectory });
        await firstStaffLocked.promise;
        const second = uploadStaffImage(staffId, { buffer: secondImage }, { models: modelsB, storageDirectory });
        allowFirstToCommit.resolve();
        const [firstResult, secondResult] = await Promise.all([first, second]);
        const persisted = (await queryRows(
          'SELECT image, salary_type, base_salary, status FROM staff WHERE staff_id = :staffId', { staffId }
        ))[0];
        assert.equal(persisted.image, secondResult.image);
        assert.notEqual(firstResult.image, secondResult.image);
        assert.equal(persisted.salary_type, 'monthly');
        assert.equal(persisted.base_salary, '12345.67');
        assert.equal(persisted.status, 'Active');
        await fs.access(path.join(storageDirectory, persisted.image));
        assert.deepEqual(await fs.readdir(storageDirectory), [persisted.image]);
      } finally {
        await Promise.all([connectionA.close(), connectionB.close()]);
        await fs.rm(storageDirectory, { recursive: true, force: true });
      }
    });

    await t.test('serializes an image replacement and deletion without leaving a stale reference or file', async () => {
      const storageDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'otm-gym-db-image-delete-'));
      const staffId = await insertStaff({
        fullName: 'Database Test Concurrent Image Deletion',
        salaryType: 'hourly',
        baseSalary: '99.50'
      });
      const initialImage = await sharp({
        create: { width: 8, height: 8, channels: 3, background: '#336699' }
      }).png().toBuffer();
      const replacementImage = await sharp({
        create: { width: 10, height: 10, channels: 3, background: '#663399' }
      }).png().toBuffer();
      await uploadStaffImage(staffId, { buffer: initialImage }, { models: databaseModels, storageDirectory });
      const connectionA = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const connectionB = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const modelsA = createLifecycleModels(connectionA);
      const modelsB = createLifecycleModels(connectionB);
      for (const models of [modelsA, modelsB]) {
        const findByPk = models.Staff.findByPk.bind(models.Staff);
        models.Staff.findByPk = (staffId, options = {}) => {
          const { include: _include, ...staffOptions } = options;
          return findByPk(staffId, staffOptions);
        };
      }
      const firstStaffLocked = createDeferred();
      const allowFirstToCommit = createDeferred();
      const originalFindByPk = modelsA.Staff.findByPk.bind(modelsA.Staff);
      modelsA.Staff.findByPk = async (...arguments_) => {
        const staff = await originalFindByPk(...arguments_);
        if (arguments_[1]?.lock) {
          firstStaffLocked.resolve();
          await allowFirstToCommit.promise;
        }
        return staff;
      };

      try {
        const replacement = uploadStaffImage(staffId, { buffer: replacementImage }, { models: modelsA, storageDirectory });
        await firstStaffLocked.promise;
        const deletion = deleteStaffImage(staffId, { models: modelsB, storageDirectory });
        allowFirstToCommit.resolve();
        await Promise.all([replacement, deletion]);
        const persisted = (await queryRows(
          'SELECT image, salary_type, base_salary, status FROM staff WHERE staff_id = :staffId', { staffId }
        ))[0];
        assert.equal(persisted.image, null);
        assert.equal(persisted.salary_type, 'hourly');
        assert.equal(persisted.base_salary, '99.50');
        assert.equal(persisted.status, 'Active');
        assert.deepEqual(await fs.readdir(storageDirectory), []);
      } finally {
        await Promise.all([connectionA.close(), connectionB.close()]);
        await fs.rm(storageDirectory, { recursive: true, force: true });
      }
    });

    await t.test('lists only eligible unlinked accounts with joined counts and pagination', async () => {
      const roleRows = await queryRows(
        'SELECT role_id, name FROM roles WHERE name IN (:systemRoles)',
        { systemRoles }
      );
      const roleIds = Object.fromEntries(roleRows.map((role) => [role.name, role.role_id]));

      const eligibleReceptionistId = await insertUser({
        roleId: roleIds.Receptionist,
        email: nextEmail()
      });
      const eligibleTrainerId = await insertUser({
        roleId: roleIds.Trainer,
        email: nextEmail()
      });
      const inactiveAccountId = await insertUser({
        roleId: roleIds.Accountant,
        email: nextEmail(),
        status: 'Inactive'
      });
      const linkedAccountId = await insertUser({
        roleId: roleIds.Accountant,
        email: nextEmail()
      });
      temporaryRecords.additionalUserIds.push(
        eligibleReceptionistId,
        eligibleTrainerId,
        inactiveAccountId,
        linkedAccountId
      );
      await insertStaff({
        userId: linkedAccountId,
        status: 'Inactive',
        fullName: 'Database Test Inactive Linked Staff'
      });

      const firstPage = await listUnlinkedUsers({ page: 1, limit: 1 }, {
        models: databaseModels
      });
      const secondPage = await listUnlinkedUsers({ page: 2, limit: 1 }, {
        models: databaseModels
      });

      assert.equal(firstPage.pagination.total, 2);
      assert.equal(firstPage.pagination.totalPages, 2);
      assert.deepEqual(firstPage.users.map((user) => user.userId), [eligibleReceptionistId]);
      assert.deepEqual(secondPage.users.map((user) => user.userId), [eligibleTrainerId]);
      assert.equal(firstPage.users[0].role.name, 'Receptionist');
      assert.equal(JSON.stringify(firstPage).includes('passwordHash'), false);
      assert.equal(JSON.stringify(firstPage).includes('authVersion'), false);
    });

    await t.test('changes an ordinary linked staff account role without changing either status', async () => {
      const roleRows = await queryRows(
        'SELECT role_id, name FROM roles WHERE name IN (:roles)',
        { roles: ['Receptionist', 'Accountant'] }
      );
      const roleIds = Object.fromEntries(roleRows.map((role) => [role.name, role.role_id]));
      const targetUserId = await insertUser({
        roleId: roleIds.Receptionist,
        email: nextEmail(),
        status: 'Inactive'
      });
      temporaryRecords.additionalUserIds.push(targetUserId);
      const targetStaffId = await insertStaff({
        userId: targetUserId,
        status: 'Inactive',
        fullName: 'Database Test Role Change Staff'
      });

      const updated = await changeStaffRole(targetStaffId, 'Accountant', temporaryRecords.userId, {
        models: databaseModels
      });
      const persisted = (await queryRows(
        `SELECT users.role_id, users.auth_version, users.status AS user_status, staff.status AS staff_status
         FROM users INNER JOIN staff ON staff.user_id = users.user_id
         WHERE users.user_id = :userId`,
        { userId: targetUserId }
      ))[0];

      assert.equal(updated.user.role.name, 'Accountant');
      assert.equal(persisted.role_id, roleIds.Accountant);
      assert.equal(persisted.auth_version, 0);
      assert.equal(persisted.user_status, 'Inactive');
      assert.equal(persisted.staff_status, 'Inactive');
    });

    await t.test('assigns a new ordinary account atomically to active unlinked staff', async () => {
      const staffId = await insertStaff({ fullName: 'Database Test Account Assignment Staff' });
      const assigned = await assignStaffAccount(staffId, {
        mode: 'new', email: nextEmail(), password: 'database-test-password', role: 'Trainer'
      }, temporaryRecords.userId, { models: databaseModels });
      temporaryRecords.additionalUserIds.push(assigned.user.userId);
      const persisted = (await queryRows(
        'SELECT user_id FROM staff WHERE staff_id = :staffId', { staffId }
      ))[0];
      assert.equal(persisted.user_id, assigned.user.userId);
      assert.equal(assigned.user.role.name, 'Trainer');
    });

    await t.test('assigns an existing eligible ordinary account to active staff', async () => {
      const trainerRole = (await queryRows('SELECT role_id FROM roles WHERE name = :name', { name: 'Trainer' }))[0];
      const selectedUserId = await insertUser({ roleId: trainerRole.role_id, email: nextEmail() });
      temporaryRecords.additionalUserIds.push(selectedUserId);
      const staffId = await insertStaff({ fullName: 'Database Test Existing Account Assignment Staff' });

      const assigned = await assignStaffAccount(staffId, { mode: 'existing', userId: selectedUserId }, temporaryRecords.userId, {
        models: databaseModels
      });
      const persisted = (await queryRows(
        'SELECT user_id FROM staff WHERE staff_id = :staffId', { staffId }
      ))[0];
      assert.equal(assigned.user.userId, selectedUserId);
      assert.equal(persisted.user_id, selectedUserId);
    });

    await t.test('allows only one concurrent link for the same existing account', async () => {
      const trainerRole = (await queryRows('SELECT role_id FROM roles WHERE name = :name', { name: 'Trainer' }))[0];
      const selectedUserId = await insertUser({ roleId: trainerRole.role_id, email: nextEmail() });
      temporaryRecords.additionalUserIds.push(selectedUserId);
      const firstStaffId = await insertStaff({ fullName: 'Database Test Concurrent Assignment One' });
      const secondStaffId = await insertStaff({ fullName: 'Database Test Concurrent Assignment Two' });
      const connectionA = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const connectionB = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const modelsA = createLifecycleModels(connectionA);
      const modelsB = createLifecycleModels(connectionB);
      const firstUsersLocked = createDeferred();
      const allowFirstToContinue = createDeferred();
      const originalFindAll = modelsA.User.findAll.bind(modelsA.User);
      modelsA.User.findAll = async (...arguments_) => {
        const users = await originalFindAll(...arguments_);
        firstUsersLocked.resolve();
        await allowFirstToContinue.promise;
        return users;
      };

      try {
        const first = assignStaffAccount(firstStaffId, { mode: 'existing', userId: selectedUserId }, temporaryRecords.userId, { models: modelsA });
        await firstUsersLocked.promise;
        const second = assignStaffAccount(secondStaffId, { mode: 'existing', userId: selectedUserId }, temporaryRecords.userId, { models: modelsB });
        allowFirstToContinue.resolve();
        const results = await Promise.allSettled([first, second]);
        assert.equal(results[0].status, 'fulfilled');
        assert.equal(results[1].status, 'rejected');
        assert.ok(
          results[1].reason instanceof StaffAccountAssignmentConflictError ||
          results[1].reason.code === 'ACCOUNT_ALREADY_LINKED'
        );
      } finally {
        await Promise.all([connectionA.close(), connectionB.close()]);
      }

      const links = await queryRows('SELECT staff_id FROM staff WHERE user_id = :userId', { userId: selectedUserId });
      assert.equal(links.length, 1);
    });

    await t.test('rolls back a new account when linking it to staff fails', async () => {
      const staffId = await insertStaff({ fullName: 'Database Test Account Assignment Rollback Staff' });
      const email = nextEmail();
      const failingStaff = Object.create(databaseModels.Staff);
      failingStaff.findByPk = databaseModels.Staff.findByPk.bind(databaseModels.Staff);
      failingStaff.findAll = async (...arguments_) => {
        const rows = await databaseModels.Staff.findAll(...arguments_);
        for (const row of rows) {
          if (row.staffId === staffId) {
            row.update = async () => { throw new Error('forced staff-link failure'); };
          }
        }
        return rows;
      };
      const failingModels = { ...databaseModels, Staff: failingStaff };

      await assert.rejects(
        () => assignStaffAccount(staffId, {
          mode: 'new', email, password: 'database-test-password', role: 'Trainer'
        }, temporaryRecords.userId, { models: failingModels }),
        StaffAccountAssignmentUnavailableError
      );
      const users = await queryRows('SELECT user_id FROM users WHERE email = :email', { email });
      assert.deepEqual(users, []);
    });

    await t.test('fails safely when assignment links staff during a status-change transaction', async () => {
      const trainerRole = (await queryRows('SELECT role_id FROM roles WHERE name = :name', { name: 'Trainer' }))[0];
      const selectedUserId = await insertUser({ roleId: trainerRole.role_id, email: nextEmail() });
      temporaryRecords.additionalUserIds.push(selectedUserId);
      const staffId = await insertStaff({ fullName: 'Database Test Assignment Status Race Staff' });
      const connectionA = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const connectionB = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const modelsA = createLifecycleModels(connectionA);
      const modelsB = createLifecycleModels(connectionB);
      const firstUsersLocked = createDeferred();
      const allowFirstToContinue = createDeferred();
      const statusPreflightComplete = createDeferred();
      const originalFindAll = modelsA.User.findAll.bind(modelsA.User);
      const originalFindByPk = modelsB.Staff.findByPk.bind(modelsB.Staff);
      modelsA.User.findAll = async (...arguments_) => {
        const users = await originalFindAll(...arguments_);
        firstUsersLocked.resolve();
        await allowFirstToContinue.promise;
        return users;
      };
      modelsB.Staff.findByPk = async (...arguments_) => {
        const staff = await originalFindByPk(...arguments_);
        statusPreflightComplete.resolve();
        return staff;
      };

      try {
        const assignment = assignStaffAccount(staffId, { mode: 'existing', userId: selectedUserId }, temporaryRecords.userId, { models: modelsA });
        await firstUsersLocked.promise;
        const statusChange = changeStaffStatus(staffId, 'Inactive', temporaryRecords.userId, { models: modelsB });
        await statusPreflightComplete.promise;
        allowFirstToContinue.resolve();
        const results = await Promise.allSettled([assignment, statusChange]);
        assert.equal(results[0].status, 'fulfilled');
        assert.equal(results[1].status, 'rejected');
        assert.ok(results[1].reason instanceof StaffStatusChangeUnavailableError);
      } finally {
        await Promise.all([connectionA.close(), connectionB.close()]);
      }

      const persisted = (await queryRows(
        `SELECT staff.status AS staff_status, users.user_id, users.auth_version
         FROM staff INNER JOIN users ON users.user_id = staff.user_id
         WHERE staff.staff_id = :staffId`,
        { staffId }
      ))[0];
      assert.equal(persisted.staff_status, 'Active');
      assert.equal(persisted.user_id, selectedUserId);
      assert.equal(persisted.auth_version, 0);
    });

    await t.test('deactivates and reactivates ordinary staff without changing the account status', async () => {
      const roleRows = await queryRows(
        'SELECT role_id, name FROM roles WHERE name = :name',
        { name: 'Trainer' }
      );
      const targetUserId = await insertUser({ roleId: roleRows[0].role_id, email: nextEmail() });
      temporaryRecords.additionalUserIds.push(targetUserId);
      const targetStaffId = await insertStaff({
        userId: targetUserId,
        fullName: 'Database Test Employment Lifecycle Staff'
      });
      await insertSession({ userId: targetUserId, tokenHash: nextTokenHash(), tokenFamily: nextTokenFamily() });
      await insertSession({ userId: targetUserId, tokenHash: nextTokenHash(), tokenFamily: nextTokenFamily() });

      await changeStaffStatus(targetStaffId, 'Inactive', temporaryRecords.userId, { models: databaseModels });
      let persisted = (await queryRows(
        `SELECT users.status AS user_status, users.auth_version, staff.status AS staff_status,
                (SELECT COUNT(*) FROM auth_sessions WHERE user_id = users.user_id AND revoked_at IS NULL) AS active_sessions
         FROM users INNER JOIN staff ON staff.user_id = users.user_id
         WHERE users.user_id = :userId`,
        { userId: targetUserId }
      ))[0];
      assert.equal(persisted.user_status, 'Active');
      assert.equal(persisted.staff_status, 'Inactive');
      assert.equal(persisted.auth_version, 1);
      assert.equal(Number(persisted.active_sessions), 0);

      await changeStaffStatus(targetStaffId, 'Active', temporaryRecords.userId, { models: databaseModels });
      persisted = (await queryRows(
        `SELECT users.status AS user_status, users.auth_version, staff.status AS staff_status,
                (SELECT COUNT(*) FROM auth_sessions WHERE user_id = users.user_id AND revoked_at IS NULL) AS active_sessions
         FROM users INNER JOIN staff ON staff.user_id = users.user_id
         WHERE users.user_id = :userId`,
        { userId: targetUserId }
      ))[0];
      assert.equal(persisted.user_status, 'Active');
      assert.equal(persisted.staff_status, 'Active');
      assert.equal(persisted.auth_version, 1);
      assert.equal(Number(persisted.active_sessions), 0);
    });

    await t.test('rolls back employment deactivation when session revocation fails', async () => {
      const trainerRole = (await queryRows('SELECT role_id FROM roles WHERE name = :name', { name: 'Trainer' }))[0];
      const targetUserId = await insertUser({ roleId: trainerRole.role_id, email: nextEmail() });
      temporaryRecords.additionalUserIds.push(targetUserId);
      const targetStaffId = await insertStaff({ userId: targetUserId, fullName: 'Database Test Rollback Staff' });
      await insertSession({ userId: targetUserId, tokenHash: nextTokenHash(), tokenFamily: nextTokenFamily() });
      const originalUpdate = databaseModels.AuthSession.update;
      databaseModels.AuthSession.update = async () => { throw new Error('forced session update failure'); };
      try {
        await assert.rejects(
          () => changeStaffStatus(targetStaffId, 'Inactive', temporaryRecords.userId, { models: databaseModels }),
          /Unable to change the staff status/
        );
      } finally {
        databaseModels.AuthSession.update = originalUpdate;
      }
      const persisted = (await queryRows(
        `SELECT users.auth_version, staff.status AS staff_status,
                (SELECT COUNT(*) FROM auth_sessions WHERE user_id = users.user_id AND revoked_at IS NULL) AS active_sessions
         FROM users INNER JOIN staff ON staff.user_id = users.user_id
         WHERE users.user_id = :userId`,
        { userId: targetUserId }
      ))[0];
      assert.equal(persisted.auth_version, 0);
      assert.equal(persisted.staff_status, 'Active');
      assert.equal(Number(persisted.active_sessions), 1);
    });

    await t.test('requires a fresh eligible login after staff reactivation', async () => {
      const trainerRole = (await queryRows('SELECT role_id FROM roles WHERE name = :name', { name: 'Trainer' }))[0];
      const password = 'database-test-password';
      const targetUserId = await insertUser({
        roleId: trainerRole.role_id,
        email: nextEmail(),
        passwordHash: await hashPassword(password)
      });
      temporaryRecords.additionalUserIds.push(targetUserId);
      const targetStaffId = await insertStaff({ userId: targetUserId, fullName: 'Database Test Authentication Lifecycle Staff' });
      const authConfig = {
        jwtSecret: 'database-integration-test-signing-secret-32-bytes',
        jwtIssuer: 'otm-gym-db-test',
        jwtAudience: 'otm-gym-db-test-client',
        accessTokenLifetime: '15m',
        refreshTokenLifetimeSeconds: 604800,
        refreshCookie: {}
      };
      const firstLogin = await login({ email: (await queryRows('SELECT email FROM users WHERE user_id = :userId', { userId: targetUserId }))[0].email, password }, {
        models: databaseModels,
        authConfig
      });
      const oldClaims = verifyAccessToken(firstLogin.accessToken, authConfig);

      await changeStaffStatus(targetStaffId, 'Inactive', temporaryRecords.userId, { models: databaseModels });
      const invalidated = (await queryRows(
        `SELECT users.auth_version, auth_sessions.revoked_at
         FROM users INNER JOIN auth_sessions ON auth_sessions.user_id = users.user_id
         WHERE auth_sessions.token_hash = :tokenHash`,
        { tokenHash: hashRefreshToken(firstLogin.refreshToken) }
      ))[0];
      assert.equal(oldClaims.authVersion, 0);
      assert.equal(invalidated.auth_version, 1);
      assert.notEqual(invalidated.revoked_at, null);
      await assert.rejects(
        () => login({ email: firstLogin.user.email, password }, { models: databaseModels, authConfig }),
        AuthenticationError
      );

      await changeStaffStatus(targetStaffId, 'Active', temporaryRecords.userId, { models: databaseModels });
      const freshLogin = await login({ email: firstLogin.user.email, password }, { models: databaseModels, authConfig });
      assert.equal(freshLogin.user.userId, targetUserId);
      await sequelize.query('UPDATE users SET status = :status WHERE user_id = :userId', {
        replacements: { status: 'Inactive', userId: targetUserId }
      });
      await assert.rejects(
        () => login({ email: firstLogin.user.email, password }, { models: databaseModels, authConfig }),
        AuthenticationError
      );
    });

    await t.test('serializes concurrent refreshes and commits replay-detection revocation', async () => {
      const { authConfig, loginResult, userId } = await createAuthenticationFixture();
      const connectionA = createTestConnection();
      const connectionB = createTestConnection();
      const modelsA = createLifecycleModels(connectionA);
      const modelsB = createLifecycleModels(connectionB);
      const firstUserLocked = createDeferred();
      const secondUserLockAttempted = createDeferred();
      const allowFirstToCommit = createDeferred();
      const firstFindByPk = modelsA.User.findByPk.bind(modelsA.User);
      const secondFindByPk = modelsB.User.findByPk.bind(modelsB.User);

      modelsA.User.findByPk = async (...arguments_) => {
        const user = await firstFindByPk(...arguments_);
        if (arguments_[1]?.lock) {
          firstUserLocked.resolve();
          await allowFirstToCommit.promise;
        }
        return user;
      };
      modelsB.User.findByPk = async (...arguments_) => {
        if (arguments_[1]?.lock) {
          secondUserLockAttempted.resolve();
        }
        return secondFindByPk(...arguments_);
      };

      try {
        const firstRefresh = refresh(loginResult.refreshToken, { models: modelsA, authConfig });
        await firstUserLocked.promise;
        const secondRefresh = refresh(loginResult.refreshToken, { models: modelsB, authConfig });
        await secondUserLockAttempted.promise;
        allowFirstToCommit.resolve();
        const results = await Promise.allSettled([firstRefresh, secondRefresh]);

        assert.equal(results[0].status, 'fulfilled');
        assert.equal(results[1].status, 'rejected');
        assert.ok(results[1].reason instanceof RefreshAuthenticationError);
        const sessions = await queryRows(
          `SELECT revoked_at, replaced_by_session_id
           FROM auth_sessions WHERE user_id = :userId ORDER BY session_id`,
          { userId }
        );
        assert.equal(sessions.length, 2);
        assert.ok(sessions.every((session) => session.revoked_at !== null));
        assert.notEqual(sessions[0].replaced_by_session_id, null);
      } finally {
        await Promise.all([connectionA.close(), connectionB.close()]);
      }
    });

    await t.test('serializes refresh and logout so logout revokes the rotated session family', async () => {
      const { authConfig, loginResult, userId } = await createAuthenticationFixture();
      const connectionA = createTestConnection();
      const connectionB = createTestConnection();
      const modelsA = createLifecycleModels(connectionA);
      const modelsB = createLifecycleModels(connectionB);
      const firstUserLocked = createDeferred();
      const secondUserLockAttempted = createDeferred();
      const allowFirstToCommit = createDeferred();
      const firstFindByPk = modelsA.User.findByPk.bind(modelsA.User);
      const secondFindByPk = modelsB.User.findByPk.bind(modelsB.User);

      modelsA.User.findByPk = async (...arguments_) => {
        const user = await firstFindByPk(...arguments_);
        if (arguments_[1]?.lock) {
          firstUserLocked.resolve();
          await allowFirstToCommit.promise;
        }
        return user;
      };
      modelsB.User.findByPk = async (...arguments_) => {
        if (arguments_[1]?.lock) {
          secondUserLockAttempted.resolve();
        }
        return secondFindByPk(...arguments_);
      };

      try {
        const refreshOperation = refresh(loginResult.refreshToken, { models: modelsA, authConfig });
        await firstUserLocked.promise;
        const logoutOperation = logout(loginResult.refreshToken, { models: modelsB, authConfig });
        await secondUserLockAttempted.promise;
        allowFirstToCommit.resolve();
        await Promise.all([refreshOperation, logoutOperation]);

        const sessions = await queryRows(
          `SELECT revoked_at FROM auth_sessions WHERE user_id = :userId`,
          { userId }
        );
        assert.equal(sessions.length, 2);
        assert.ok(sessions.every((session) => session.revoked_at !== null));
      } finally {
        await Promise.all([connectionA.close(), connectionB.close()]);
      }
    });

    await t.test('serializes logout and logout-all with complete revocation and one auth-version increment', async () => {
      const { authConfig, loginResult, userId } = await createAuthenticationFixture();
      await login(
        { email: loginResult.user.email, password: 'database-test-password' },
        { models: databaseModels, authConfig }
      );
      const connectionA = createTestConnection();
      const connectionB = createTestConnection();
      const modelsA = createLifecycleModels(connectionA);
      const modelsB = createLifecycleModels(connectionB);
      const firstUserLocked = createDeferred();
      const secondUserLockAttempted = createDeferred();
      const allowFirstToCommit = createDeferred();
      const firstFindByPk = modelsA.User.findByPk.bind(modelsA.User);
      const secondFindByPk = modelsB.User.findByPk.bind(modelsB.User);

      modelsA.User.findByPk = async (...arguments_) => {
        const user = await firstFindByPk(...arguments_);
        if (arguments_[1]?.lock) {
          firstUserLocked.resolve();
          await allowFirstToCommit.promise;
        }
        return user;
      };
      modelsB.User.findByPk = async (...arguments_) => {
        if (arguments_[1]?.lock) {
          secondUserLockAttempted.resolve();
        }
        return secondFindByPk(...arguments_);
      };

      try {
        const logoutOperation = logout(loginResult.refreshToken, { models: modelsA, authConfig });
        await firstUserLocked.promise;
        const logoutAllOperation = logoutAll(userId, { models: modelsB, authConfig });
        await secondUserLockAttempted.promise;
        allowFirstToCommit.resolve();
        await Promise.all([logoutOperation, logoutAllOperation]);

        const user = (await queryRows(
          'SELECT auth_version FROM users WHERE user_id = :userId',
          { userId }
        ))[0];
        const activeSessions = (await queryRows(
          `SELECT COUNT(*) AS count FROM auth_sessions
           WHERE user_id = :userId AND revoked_at IS NULL`,
          { userId }
        ))[0];
        assert.equal(user.auth_version, 1);
        assert.equal(Number(activeSessions.count), 0);
      } finally {
        await Promise.all([connectionA.close(), connectionB.close()]);
      }
    });

    await t.test('serializes concurrent Admin deactivation across separate MySQL connections', async () => {
      const adminRole = (await queryRows('SELECT role_id FROM roles WHERE name = :name', { name: 'Admin' }))[0];
      const firstAdminId = await insertUser({ roleId: adminRole.role_id, email: nextEmail() });
      const secondAdminId = await insertUser({ roleId: adminRole.role_id, email: nextEmail() });
      temporaryRecords.additionalUserIds.push(firstAdminId, secondAdminId);
      const adminEmails = await queryRows(
        'SELECT user_id, email FROM users WHERE user_id IN (:userIds) ORDER BY user_id',
        { userIds: [firstAdminId, secondAdminId] }
      );
      await sequelize.query('UPDATE staff SET status = :status WHERE user_id = :userId', {
        replacements: { status: 'Inactive', userId: temporaryRecords.userId }
      });

      const connectionA = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const connectionB = new Sequelize(testConfig.database, testConfig.username, testConfig.password, {
        host: testConfig.host, port: testConfig.port, dialect: testConfig.dialect, logging: false,
        dialectOptions: testConfig.dialectOptions
      });
      const modelsA = createLifecycleModels(connectionA);
      const modelsB = createLifecycleModels(connectionB);
      const firstUsersLocked = createDeferred();
      const allowFirstToContinue = createDeferred();
      const originalFindAll = modelsA.User.findAll.bind(modelsA.User);
      modelsA.User.findAll = async (...arguments_) => {
        const users = await originalFindAll(...arguments_);
        firstUsersLocked.resolve();
        await allowFirstToContinue.promise;
        return users;
      };

      try {
        const first = changeAdminStatus(modelsA, adminEmails[0].email, 'Inactive');
        await firstUsersLocked.promise;
        const second = changeAdminStatus(modelsB, adminEmails[1].email, 'Inactive');
        allowFirstToContinue.resolve();
        const results = await Promise.allSettled([first, second]);
        assert.equal(results[0].status, 'fulfilled');
        assert.equal(results[1].status, 'rejected');
        assert.ok(results[1].reason instanceof AdminLifecycleConflictError);
      } finally {
        await Promise.all([connectionA.close(), connectionB.close()]);
      }

      const activeAdmins = await queryRows(
        `SELECT users.user_id
         FROM users LEFT JOIN staff ON staff.user_id = users.user_id
         WHERE users.role_id = :roleId AND users.status = 'Active'
           AND (staff.staff_id IS NULL OR staff.status = 'Active')`,
        { roleId: adminRole.role_id }
      );
      assert.equal(activeAdmins.length, 1);
    });

    await t.test('enforces auth session constraints and replacement behavior', async () => {
      const firstSessionId = await insertSession({
        userId: temporaryRecords.userId,
        tokenHash: nextTokenHash(),
        tokenFamily: nextTokenFamily()
      });
      const duplicateHash = nextTokenHash();
      await insertSession({
        userId: temporaryRecords.userId,
        tokenHash: duplicateHash,
        tokenFamily: nextTokenFamily()
      });
      await expectRejected(
        insertSession({
          userId: temporaryRecords.userId,
          tokenHash: duplicateHash,
          tokenFamily: nextTokenFamily()
        })
      );
      await expectRejected(
        insertSession({
          userId: 4294967295,
          tokenHash: nextTokenHash(),
          tokenFamily: nextTokenFamily()
        })
      );
      await expectRejected(
        insertSession({
          userId: temporaryRecords.userId,
          tokenHash: nextTokenHash(),
          tokenFamily: nextTokenFamily(),
          replacementId: 999999999999
        })
      );

      const replacementSessionId = await insertSession({
        userId: temporaryRecords.userId,
        tokenHash: nextTokenHash(),
        tokenFamily: nextTokenFamily()
      });
      await sequelize.query(
        'UPDATE auth_sessions SET replaced_by_session_id = :replacementSessionId WHERE session_id = :sessionId',
        { replacements: { replacementSessionId, sessionId: firstSessionId } }
      );
      await sequelize.query('DELETE FROM auth_sessions WHERE session_id = :sessionId', {
        replacements: { sessionId: replacementSessionId }
      });

      const session = (await queryRows(
        'SELECT replaced_by_session_id FROM auth_sessions WHERE session_id = :sessionId',
        { sessionId: firstSessionId }
      ))[0];
      assert.equal(session.replaced_by_session_id, null);
    });

    await t.test('global revocation dry run performs no writes in the isolated test database', async () => {
      await validateConnection(sequelize, {
        database: testConfig.database,
        host: testConfig.host,
        port: testConfig.port,
        dialect: testConfig.dialect,
        username: testConfig.username
      });

      const before = await globalStateFingerprint();
      const summary = await revokeAllSessions(createLifecycleModels(sequelize), { dryRun: true });
      const after = await globalStateFingerprint();

      assert.deepEqual(after, before);
      assert.equal(summary.dryRun, true);
      assert.equal(summary.sessionsRevoked, 0);
      assert.equal(summary.authVersionsUpdated, 0);
      assert.equal(summary.unrevokedSessionsBefore, before.unrevokedSessions);
      assert.equal(summary.verified, null);
    });

    await t.test('global revocation revokes all unrevoked sessions without changing other records', async () => {
      const roleId = (await queryRows('SELECT role_id FROM roles WHERE name = :name', {
        name: 'Receptionist'
      }))[0].role_id;
      const firstUserId = await insertUser({ roleId, email: nextEmail() });
      const secondUserId = await insertUser({ roleId, email: nextEmail() });
      temporaryRecords.additionalUserIds.push(firstUserId, secondUserId);

      const preservedTokenHash = nextTokenHash();
      const previousRevocation = new Date('2020-01-01T00:00:00.000Z');
      await sequelize.query(
        `INSERT INTO auth_sessions
          (user_id, token_hash, token_family, expires_at, revoked_at)
         VALUES
          (:userId, :tokenHash, :tokenFamily, DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 1 DAY), :revokedAt)`,
        {
          replacements: {
            userId: firstUserId,
            tokenHash: preservedTokenHash,
            tokenFamily: nextTokenFamily(),
            revokedAt: previousRevocation
          }
        }
      );
      const preservedSession = (await queryRows(
        'SELECT session_id FROM auth_sessions WHERE token_hash = :tokenHash',
        { tokenHash: preservedTokenHash }
      ))[0];
      temporaryRecords.sessionIds.push(preservedSession.session_id);

      await insertSession({ userId: firstUserId, tokenHash: nextTokenHash(), tokenFamily: nextTokenFamily() });
      await insertSession({ userId: secondUserId, tokenHash: nextTokenHash(), tokenFamily: nextTokenFamily() });

      const before = await globalStateFingerprint();
      const beforeAccounts = await queryRows(
        'SELECT user_id, auth_version, password_hash, status FROM users ORDER BY user_id'
      );
      const beforeRoles = await queryRows('SELECT role_id, name FROM roles ORDER BY role_id');
      const beforeStaff = await queryRows('SELECT staff_id, user_id, status FROM staff ORDER BY staff_id');
      const unrevokedBefore = before.unrevokedSessions;

      const summary = await revokeAllSessions(createLifecycleModels(sequelize));

      const after = await globalStateFingerprint();
      assert.equal(summary.verified, true);
      assert.equal(summary.sessionsRevoked, unrevokedBefore);
      assert.equal(summary.authVersionsUpdated, before.users);
      assert.deepEqual(
        [summary.usersBefore, summary.usersAfter],
        [before.users, after.users]
      );
      assert.deepEqual(
        [summary.rolesBefore, summary.rolesAfter],
        [before.roles, after.roles]
      );
      assert.deepEqual(
        [summary.staffBefore, summary.staffAfter],
        [before.staff, after.staff]
      );
      assert.deepEqual(
        [summary.sessionsBefore, summary.sessionsAfter],
        [before.sessions, after.sessions]
      );
      assert.deepEqual(
        [summary.unrevokedSessionsBefore, summary.unrevokedSessionsAfter],
        [unrevokedBefore, 0]
      );

      assert.equal(after.unrevokedSessions, 0);
      assert.equal(after.sessions, before.sessions);
      assert.equal(after.roles, before.roles);
      assert.equal(after.staff, before.staff);
      assert.deepEqual(
        await queryRows('SELECT role_id, name FROM roles ORDER BY role_id'),
        beforeRoles
      );
      assert.deepEqual(
        await queryRows('SELECT staff_id, user_id, status FROM staff ORDER BY staff_id'),
        beforeStaff
      );

      const afterAccounts = await queryRows(
        'SELECT user_id, auth_version, password_hash, status FROM users ORDER BY user_id'
      );
      assert.equal(afterAccounts.length, beforeAccounts.length);
      afterAccounts.forEach((row, index) => {
        assert.equal(row.user_id, beforeAccounts[index].user_id);
        assert.equal(row.auth_version, beforeAccounts[index].auth_version + 1);
        assert.equal(row.password_hash, beforeAccounts[index].password_hash);
        assert.equal(row.status, beforeAccounts[index].status);
      });

      const preservedAfter = (await queryRows(
        `SELECT COUNT(*) AS count FROM auth_sessions
         WHERE session_id = :sessionId AND revoked_at = :revokedAt`,
        { sessionId: preservedSession.session_id, revokedAt: previousRevocation }
      ))[0];
      assert.equal(Number(preservedAfter.count), 1);
    });

    await t.test('expense creation waits for category changes and rejects an inactive category', async () => {
      const { createExpense, InvalidExpenseCategoryError } = require('../src/services/expense/expense.service');
      const m = databaseModels;
      const category = await m.ExpenseCategory.create({ name: `lock-${Date.now()}-${nextValue()}`, status: 'Active' });
      const transaction = await sequelize.transaction();
      let pending;
      try {
        await sequelize.query('SELECT category_id FROM expense_categories WHERE category_id = :id FOR UPDATE', {
          replacements: { id: category.categoryId }, transaction
        });
        const entered = createDeferred();
        const categoryModel = { async findByPk(...args) { entered.resolve(); return m.ExpenseCategory.findByPk(...args); } };
        pending = createExpense({ categoryId: Number(category.categoryId), expenseDate: '2026-12-01', amount: '1.00', description: 'lock test' }, temporaryRecords.userId, { models: { ...m, ExpenseCategory: categoryModel } });
        await entered.promise;
        const settled = await Promise.race([pending.then(() => true, () => true), new Promise((resolve) => setTimeout(() => resolve(false), 50))]);
        assert.equal(settled, false, 'expense creation must wait for the locked category');
        await sequelize.query("UPDATE expense_categories SET status = 'Inactive' WHERE category_id = :id", { replacements: { id: category.categoryId }, transaction });
        await transaction.commit();
        await assert.rejects(pending, InvalidExpenseCategoryError);
        assert.equal(await m.Expense.count({ where: { categoryId: category.categoryId } }), 0);
      } finally {
        if (!transaction.finished) await transaction.rollback();
        if (pending) await pending.catch(() => {});
        await m.Expense.destroy({ where: { categoryId: category.categoryId } });
        await category.destroy();
      }
    });

    await t.test('equipment and expense inserts roll back when their reload fails', async () => {
      const { createEquipment } = require('../src/services/equipment/equipment.service');
      const { createExpense } = require('../src/services/expense/expense.service');
      const m = databaseModels;
      const name = `rollback-${Date.now()}-${nextValue()}`;
      const category = await m.ExpenseCategory.create({ name, status: 'Active' });
      try {
        const equipmentModel = { async create(values, options) {
          const row = await m.Equipment.create(values, options);
          row.reload = async () => { throw new Error('forced reload failure'); };
          return row;
        } };
        await assert.rejects(createEquipment({ name, quantity: 1, conditionStatus: 'Good' }, { models: { ...m, Equipment: equipmentModel } }));
        assert.equal(await m.Equipment.count({ where: { name } }), 0);
        const expenseModel = { create: (...args) => m.Expense.create(...args), async findByPk() { throw new Error('forced reload failure'); } };
        await assert.rejects(createExpense({ categoryId: Number(category.categoryId), expenseDate: '2026-12-01', amount: '1.00', description: name }, temporaryRecords.userId, { models: { ...m, Expense: expenseModel } }));
        assert.equal(await m.Expense.count({ where: { categoryId: category.categoryId } }), 0);
      } finally {
        await m.Expense.destroy({ where: { categoryId: category.categoryId } });
        await m.Equipment.destroy({ where: { name } });
        await category.destroy();
      }
    });

    await t.test('returns BIGINT identifiers and DECIMAL monetary values as exact strings', async () => {
      const suffix = `numeric-${Date.now()}-${nextValue()}`;
      const identifiers = ['9007199254740991', '9007199254740993', '9007199254740995'];
      const amounts = ['0.10', '0.29', '12345678.91', '9999999999.99'];
      await withTemporaryModelTables(
        ['members', 'payments'],
        async (transaction, temporaryModels) => {
            const { Member, Payment } = temporaryModels;
            for (const [index, memberId] of identifiers.entries()) {
              await Member.create({
                member_id: memberId,
                member_code: `${suffix}-${index}`,
                full_name: suffix,
                phone: `+95900000${index}`
              }, { transaction });
            }
            const members = await Member.findAll({
              where: { member_code: identifiers.map((_, index) => `${suffix}-${index}`) },
              order: [['member_id', 'ASC']],
              transaction
            });
            assert.deepEqual(members.map((member) => member.member_id), identifiers);
            members.forEach((member) => assert.equal(typeof member.member_id, 'string'));
            for (const [index, amount] of amounts.entries()) {
              await Payment.create({
                receipt_no: `${suffix}-${index}`,
                payment_type: 'daily',
                member_id: identifiers[2],
                payment_method: 'cash',
                amount,
                currency: 'MMK'
              }, { transaction });
            }
            const payments = await Payment.findAll({
              where: { receipt_no: amounts.map((_, index) => `${suffix}-${index}`) },
              order: [['receipt_no', 'ASC']],
              transaction
            });
            assert.deepEqual(payments.map((payment) => payment.amount), amounts);
            payments.forEach((payment) => {
              assert.equal(typeof payment.payment_id, 'string');
              assert.equal(typeof payment.member_id, 'string');
              assert.equal(typeof payment.amount, 'string');
              assert.equal(payment.member_id, identifiers[2]);
            });
          }
      );
    });

    await cleanupTemporaryRecords();
    await assertTestDatabase();

    await t.test('keeps migrations, tables, roles, and seeder history after cleanup without leftover fixtures', async () => {
      const migrations = await queryRows('SELECT name FROM SequelizeMeta ORDER BY name');
      assert.deepEqual(migrations.map((migration) => migration.name), migrationNames);

      const tables = await tableNames();
      const applicationTables = tables.filter(
        (name) => !['SequelizeMeta', 'SequelizeData'].includes(name)
      );
      const expectedApplicationTables = [...new Set([
        ...expectedSchemaTables,
        ...Object.values(expectedModelTables),
        'pending_registrations'
      ])].sort();
      assert.deepEqual(applicationTables, expectedApplicationTables);

      const staffColumns = await queryRows(
        `SELECT column_name
         FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'staff'
         ORDER BY ordinal_position`
      );
      assert.deepEqual(staffColumns.map((column) => column.COLUMN_NAME), [
        'staff_id', 'user_id', 'full_name', 'phone', 'contact_email', 'position',
        'hire_date', 'salary_type', 'base_salary', 'image', 'status', 'created_at', 'updated_at'
      ]);

      const roles = await queryRows(
        'SELECT name FROM roles WHERE name IN (:systemRoles) ORDER BY name',
        { systemRoles }
      );
      assert.deepEqual(roles.map((role) => role.name), [...systemRoles].sort());
      const roleCounts = await queryRows(
        `SELECT name, COUNT(*) AS count
         FROM roles
         WHERE name IN (:systemRoles)
         GROUP BY name`,
        { systemRoles }
      );
      assert.deepEqual(
        roleCounts.map((role) => Number(role.count)).sort(),
        [1, 1, 1, 1]
      );

      const seedHistory = await queryRows('SELECT name FROM SequelizeData ORDER BY name');
      assert.deepEqual(seedHistory.map((seed) => seed.name), [seederName]);

      await assertApplicationCollations();

      const allowedRemainingRecords = {
        roles: 4,
        membership_settings: 1
      };
      for (const table of applicationTables) {
        const count = await sequelize
          .getQueryInterface()
          .rawSelect(table, {
            attributes: [
              [Sequelize.fn('COUNT', Sequelize.literal('*')), 'count']
            ]
          }, 'count');
        const allowedCount = allowedRemainingRecords[table] ?? 0;
        assert.ok(
          Number(count) <= allowedCount,
          `Unexpected remaining records in ${table}: ${count} exceeds ${allowedCount}`
        );
      }
    });
  } finally {
    if (preflightPassed) await cleanupTemporaryRecords();
    await Promise.all([sequelize.close(), databaseModels.sequelize.close()]);
  }
});
