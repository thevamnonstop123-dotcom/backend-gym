'use strict';

// This guarded suite is intentionally invoked only by npm run test:db.

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');
const { Sequelize } = require('sequelize');
const { getDatabaseConfig } = require('../src/config/env');

const backendDirectory = path.resolve(__dirname, '..');
const sequelizeCli = path.join(
  backendDirectory,
  'node_modules',
  '.bin',
  'sequelize-cli'
);
const seederName = '20261202000004-initialize-system-roles.js';
const systemRoles = ['Admin', 'Receptionist', 'Trainer', 'Accountant'];
const migrationNames = [
  '20261202000000-create-roles.js',
  '20261202000001-create-users.js',
  '20261202000002-create-staff.js',
  '20261202000003-create-auth-sessions.js'
];
const expectedSchemaTables = [
  'auth_sessions',
  'roles',
  'staff',
  'users'
];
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
  staffIds: [],
  sessionIds: []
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

async function assertTestDatabase() {
  const rows = await sequelize.query('SELECT DATABASE() AS database_name', {
    type: Sequelize.QueryTypes.SELECT
  });

  assert.equal(rows[0].database_name, testConfig.database);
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
  execFileSync(sequelizeCli, arguments_, {
    cwd: backendDirectory,
    env: process.env,
    encoding: 'utf8',
    stdio: 'pipe'
  });
}

async function expectRejected(operation) {
  await assert.rejects(operation);
}

function getInsertId(result, metadata) {
  const insertId =
    result?.insertId ??
    metadata?.insertId ??
    (Number.isSafeInteger(result) ? result : undefined);
  assert.ok(insertId, 'Expected an auto-increment insert ID.');
  return insertId;
}

async function insertUser({ roleId, email, status = 'Active' }) {
  const [result, metadata] = await sequelize.query(
    `INSERT INTO users (role_id, email, password_hash, status)
     VALUES (:roleId, :email, :passwordHash, :status)`,
    {
      replacements: {
        roleId,
        email,
        passwordHash: 'database-integration-test-password-hash',
        status
      }
    }
  );

  return getInsertId(result, metadata);
}

async function insertStaff({ userId = null, status = 'Active', fullName }) {
  const [result, metadata] = await sequelize.query(
    `INSERT INTO staff (user_id, full_name, status)
     VALUES (:userId, :fullName, :status)`,
    { replacements: { userId, fullName, status } }
  );

  const staffId = getInsertId(result, metadata);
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

  const sessionId = getInsertId(result, metadata);
  temporaryRecords.sessionIds.push(sessionId);
  return sessionId;
}

async function cleanupTemporaryRecords() {
  await assertTestDatabase();
  const tables = await tableNames();

  if (!['auth_sessions', 'staff', 'users'].every((name) => tables.includes(name))) {
    return;
  }

  if (temporaryRecords.userId) {
    await sequelize.query('DELETE FROM auth_sessions WHERE user_id = :userId', {
      replacements: { userId: temporaryRecords.userId }
    });
    await sequelize.query('DELETE FROM staff WHERE user_id = :userId', {
      replacements: { userId: temporaryRecords.userId }
    });
  }

  for (const staffId of temporaryRecords.staffIds) {
    await sequelize.query('DELETE FROM staff WHERE staff_id = :staffId', {
      replacements: { staffId }
    });
  }

  if (temporaryRecords.userId) {
    await sequelize.query('DELETE FROM users WHERE user_id = :userId', {
      replacements: { userId: temporaryRecords.userId }
    });
  }
}

test('database migrations and constraints', { timeout: 60000 }, async (t) => {
  await sequelize.authenticate();
  await assertTestDatabase();

  try {
    await t.test('starts with an empty disposable test database', async () => {
      assert.deepEqual(await tableNames(), []);
    });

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

    const adminRole = (await queryRows(
      'SELECT role_id FROM roles WHERE name = :name',
      { name: 'Admin' }
    ))[0];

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

    await cleanupTemporaryRecords();
    await assertTestDatabase();
    runCli('db:migrate:undo:all', '--env', 'test');

    await t.test('rolls back migrations in reverse dependency order', async () => {
      const migrations = await queryRows('SELECT name FROM SequelizeMeta');
      assert.deepEqual(migrations, []);
      const tables = await tableNames();
      assert.deepEqual(
        expectedSchemaTables.some((name) => tables.includes(name)),
        false
      );
    });

    await t.test('safely resets seeder history before reapplying migrations', async () => {
      const seedHistory = await queryRows('SELECT name FROM SequelizeData');
      assert.deepEqual(seedHistory.map((seed) => seed.name), [seederName]);
      await assertTestDatabase();
      await sequelize.query('DELETE FROM SequelizeData WHERE name = :name', {
        replacements: { name: seederName }
      });
    });

    await assertTestDatabase();
    runCli('db:migrate', '--env', 'test');
    await assertTestDatabase();
    runCli('db:seed:all', '--env', 'test');

    await t.test('reapplies all migrations and initializes roles again', async () => {
      const migrations = await queryRows('SELECT name FROM SequelizeMeta ORDER BY name');
      assert.deepEqual(migrations.map((migration) => migration.name), migrationNames);
      const roles = await queryRows(
        'SELECT name FROM roles WHERE name IN (:systemRoles) ORDER BY name',
        { systemRoles }
      );
      assert.deepEqual(roles.map((role) => role.name), [...systemRoles].sort());
    });

    await assertTestDatabase();
    runCli('db:migrate:undo:all', '--env', 'test');

    await t.test('returns the disposable test database to an empty state', async () => {
      assert.deepEqual(await tableNames(), ['SequelizeData', 'SequelizeMeta']);

      const seedHistory = await queryRows('SELECT name FROM SequelizeData');
      assert.deepEqual(seedHistory.map((seed) => seed.name), [seederName]);

      await assertTestDatabase();
      await sequelize.query('DROP TABLE SequelizeData');
      await sequelize.query('DROP TABLE SequelizeMeta');
      assert.deepEqual(await tableNames(), []);
    });
  } finally {
    try {
      await cleanupTemporaryRecords();
    } finally {
      await sequelize.close();
    }
  }
});
