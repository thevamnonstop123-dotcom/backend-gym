"use strict";

// This guarded suite is intentionally invoked only by npm run test:db.

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const sharp = require("sharp");
const test = require("node:test");
const { Sequelize } = require("sequelize");
const { getDatabaseConfig } = require("../src/config/env");
const databaseModels = require("../src/models");
const initializeAuthSession = require("../src/models/auth-session.model");
const initializeRole = require("../src/models/role.model");
const initializeStaff = require("../src/models/staff.model");
const initializeUser = require("../src/models/user.model");
const {
  AdminLifecycleConflictError,
  changeAdminStatus,
} = require("../src/scripts/admin-lifecycle");
const {
  revokeAllSessions,
  validateConnection,
} = require("../src/scripts/revoke-all-sessions");
const {
  login,
  refresh,
  logout,
  logoutAll,
  AuthenticationError,
  RefreshAuthenticationError,
} = require("../src/services/auth.service");
const { listUnlinkedUsers } = require("../src/services/user.service");
const {
  assignStaffAccount,
  changeStaffRole,
  changeStaffStatus,
  createStaff,
  updateStaff,
  StaffAccountAssignmentConflictError,
  StaffAccountAssignmentUnavailableError,
  StaffStatusChangeUnavailableError,
} = require("../src/services/staff/staff.service");
const { hashPassword } = require("../src/utils/password");
const { hashRefreshToken, verifyAccessToken } = require("../src/utils/token");
const {
  deleteStaffImage,
  uploadStaffImage,
} = require("../src/services/staff/staff-image.service");

const backendDirectory = path.resolve(__dirname, "..");
const sequelizeCli = path.join(
  backendDirectory,
  "node_modules",
  "sequelize-cli",
  "lib",
  "sequelize",
);
const seederName = "20261202000004-initialize-system-roles.js";
const systemRoles = ["Admin", "Receptionist", "Trainer", "Accountant"];
const migrationNames = [
  "20261202000000-create-roles.js",
  "20261202000001-create-users.js",
  "20261202000002-create-staff.js",
  "20261202000003-create-auth-sessions.js",
  "20261207111809-create-trainers.js",
  "20261207111955-create-members.js",
  "20261207112022-create-membership-plans.js",
  "20261207112047-create-daily-passes.js",
  "20261207112111-create-promotions.js",
  "20261207112137-create-equipment.js",
  "20261207112204-create-expense-categories.js",
  "20261207112257-create-subscriptions.js",
  "20261207112324-create-payments.js",
  "20261207112349-create-expenses.js",
  "20261207112419-create-gym-member-attendances.js",
  "20261207112446-create-staff-work-attendance.js",
  "20261207112509-create-gym-classes.js",
  "20261207112534-create-class-bookings.js",
  "20261207112615-create-class-attendance.js",
  "20261207112640-create-staff-reports.js",
  "20261207112703-create-notifications.js",
  "20261207112726-create-notification-recipients.js",
  "20261208012900-add-announced-to-plans.js",
  "20261210043944-add-guest-attendance-unique-index.js",
];
const expectedSchemaTables = [
  "auth_sessions",
  "class_attendance",
  "class_bookings",
  "daily_passes",
  "equipment",
  "expense_categories",
  "expenses",
  "gym_classes",
  "gym_member_attendances",
  "members",
  "membership_plans",
  "notification_recipients",
  "notifications",
  "payments",
  "promotions",
  "roles",
  "staff",
  "staff_reports",
  "staff_work_attendance",
  "subscriptions",
  "trainers",
  "users",
];
const testDatabaseName = process.env.TEST_DB_NAME;

if (process.env.NODE_ENV !== "test") {
  throw new Error("Database integration tests require NODE_ENV=test.");
}

if (!testDatabaseName || testDatabaseName.trim() === "") {
  throw new Error(
    "Database integration tests require an explicit TEST_DB_NAME.",
  );
}

const testConfig = getDatabaseConfig("test");
const developmentConfig = getDatabaseConfig("development");

function isLoopbackHost(host) {
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

if (!isLoopbackHost(testConfig.host)) {
  throw new Error("Database integration tests require a loopback DB_HOST.");
}

if (testConfig.database !== testDatabaseName) {
  throw new Error("TEST_DB_NAME does not match the configured test database.");
}

if (testConfig.database === developmentConfig.database) {
  throw new Error("TEST_DB_NAME must not match DB_NAME.");
}

if (/prod(uction)?/i.test(testConfig.database)) {
  throw new Error(
    "Database integration tests refuse production-named databases.",
  );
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
    dialectOptions: testConfig.dialectOptions,
  },
);

const temporaryRecords = {
  userId: null,
  additionalUserIds: [],
  staffIds: [],
  sessionIds: [],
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
  return nextValue().toString(16).padStart(64, "0");
}

function nextTokenFamily() {
  return `00000000-0000-4000-8000-${nextValue().toString().padStart(12, "0")}`;
}

async function assertTestDatabase() {
  const rows = await sequelize.query("SELECT DATABASE() AS database_name", {
    type: Sequelize.QueryTypes.SELECT,
  });

  assert.equal(rows[0].database_name, testConfig.database);
}

async function assertTestDatabaseCollation() {
  const rows = await queryRows(
    `SELECT DEFAULT_CHARACTER_SET_NAME AS charset, DEFAULT_COLLATION_NAME AS collation
     FROM information_schema.schemata
     WHERE schema_name = DATABASE()`,
  );

  assert.deepEqual(rows, [
    { charset: "utf8mb4", collation: "utf8mb4_general_ci" },
  ]);
}

async function assertApplicationCollations() {
  const tables = await queryRows(
    `SELECT TABLE_NAME AS tableName, TABLE_COLLATION AS collation
     FROM information_schema.tables
     WHERE table_schema = DATABASE()
       AND table_name IN ('roles', 'users', 'staff', 'auth_sessions')
     ORDER BY table_name`,
  );
  assert.deepEqual(tables, [
    { tableName: "auth_sessions", collation: "utf8mb4_general_ci" },
    { tableName: "roles", collation: "utf8mb4_general_ci" },
    { tableName: "staff", collation: "utf8mb4_general_ci" },
    { tableName: "users", collation: "utf8mb4_general_ci" },
  ]);

  const tokenColumns = await queryRows(
    `SELECT COLUMN_NAME AS columnName, CHARACTER_SET_NAME AS charset, COLLATION_NAME AS collation
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'auth_sessions'
       AND column_name IN ('token_hash', 'token_family')
     ORDER BY column_name`,
  );
  assert.deepEqual(tokenColumns, [
    { columnName: "token_family", charset: "ascii", collation: "ascii_bin" },
    { columnName: "token_hash", charset: "ascii", collation: "ascii_bin" },
  ]);
}

async function tableNames() {
  const rows = await sequelize.query("SHOW TABLES", {
    type: Sequelize.QueryTypes.SELECT,
  });

  return rows.map((row) => Object.values(row)[0]).sort();
}

async function queryRows(sql, replacements = {}) {
  return sequelize.query(sql, {
    replacements,
    type: Sequelize.QueryTypes.SELECT,
  });
}

function getCaseInsensitive(row, columnName) {
  const entry = Object.entries(row).find(
    ([key]) => key.toLowerCase() === columnName.toLowerCase(),
  );
  return entry?.[1];
}

function normalizeStaffColumnMetadata(row) {
  const columnType = String(
    getCaseInsensitive(row, "column_type"),
  ).toLowerCase();
  return {
    COLUMN_NAME: String(getCaseInsensitive(row, "column_name")).toLowerCase(),
    COLUMN_TYPE: columnType.replace(
      /^int(?:\(\d+\))?\s+unsigned$/,
      "int unsigned",
    ),
    IS_NULLABLE: String(getCaseInsensitive(row, "is_nullable")).toUpperCase(),
  };
}

function runCli(...arguments_) {
  assert.ok(
    require("node:fs").existsSync(sequelizeCli),
    "sequelize-cli is required.",
  );
  execFileSync(process.execPath, [sequelizeCli, ...arguments_], {
    cwd: backendDirectory,
    env: process.env,
    encoding: "utf8",
    stdio: "pipe",
  });
}

function createLifecycleModels(connection) {
  return {
    sequelize: connection,
    Role: initializeRole(connection, Sequelize.DataTypes),
    User: initializeUser(connection, Sequelize.DataTypes),
    Staff: initializeStaff(connection, Sequelize.DataTypes),
    AuthSession: initializeAuthSession(connection, Sequelize.DataTypes),
  };
}

function createTestConnection() {
  return new Sequelize(
    testConfig.database,
    testConfig.username,
    testConfig.password,
    {
      host: testConfig.host,
      port: testConfig.port,
      dialect: testConfig.dialect,
      logging: false,
      dialectOptions: testConfig.dialectOptions,
    },
  );
}

function createAuthenticationConfig() {
  return {
    jwtSecret: "database-integration-test-signing-secret-32-bytes",
    jwtIssuer: "otm-gym-db-test",
    jwtAudience: "otm-gym-db-test-client",
    accessTokenLifetime: "15m",
    refreshTokenLifetimeSeconds: 604800,
    refreshCookie: {},
  };
}

async function createAuthenticationFixture() {
  const trainerRole = (
    await queryRows("SELECT role_id FROM roles WHERE name = :name", {
      name: "Trainer",
    })
  )[0];
  const password = "database-test-password";
  const userId = await insertUser({
    roleId: trainerRole.role_id,
    email: nextEmail(),
    passwordHash: await hashPassword(password),
  });
  temporaryRecords.additionalUserIds.push(userId);
  const email = (
    await queryRows("SELECT email FROM users WHERE user_id = :userId", {
      userId,
    })
  )[0].email;
  const authConfig = createAuthenticationConfig();
  const loginResult = await login(
    { email, password },
    { models: databaseModels, authConfig },
  );

  return { authConfig, loginResult, userId };
}

function createDeferred() {
  let resolve;
  const promise = new Promise((nextResolve) => {
    resolve = nextResolve;
  });
  return { promise, resolve };
}

async function expectRejected(operation) {
  await assert.rejects(operation);
}

function getInsertId(result, metadata) {
  const insertId =
    result?.insertId ??
    metadata?.insertId ??
    (Number.isSafeInteger(result) ? result : undefined);
  assert.ok(insertId, "Expected an auto-increment insert ID.");
  return insertId;
}

async function insertUser({
  roleId,
  email,
  status = "Active",
  passwordHash = "database-integration-test-password-hash",
}) {
  const [result, metadata] = await sequelize.query(
    `INSERT INTO users (role_id, email, password_hash, status)
     VALUES (:roleId, :email, :passwordHash, :status)`,
    {
      replacements: {
        roleId,
        email,
        passwordHash,
        status,
      },
    },
  );

  return getInsertId(result, metadata);
}

async function insertStaff({
  userId = null,
  status = "Active",
  fullName,
  phone = null,
  contactEmail = null,
  salaryType = null,
  baseSalary = null,
  image = null,
}) {
  const [result, metadata] = await sequelize.query(
    `INSERT INTO staff (user_id, full_name, phone, contact_email, status, salary_type, base_salary, image)
     VALUES (:userId, :fullName, :phone, :contactEmail, :status, :salaryType, :baseSalary, :image)`,
    {
      replacements: {
        userId,
        fullName,
        phone,
        contactEmail,
        status,
        salaryType,
        baseSalary,
        image,
      },
    },
  );

  const staffId = getInsertId(result, metadata);
  temporaryRecords.staffIds.push(staffId);
  return staffId;
}

async function insertSession({
  userId,
  tokenHash,
  tokenFamily,
  replacementId = null,
}) {
  const [result, metadata] = await sequelize.query(
    `INSERT INTO auth_sessions
      (user_id, token_hash, token_family, expires_at, replaced_by_session_id)
     VALUES
      (:userId, :tokenHash, :tokenFamily, DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 1 DAY), :replacementId)`,
    { replacements: { userId, tokenHash, tokenFamily, replacementId } },
  );

  const sessionId = getInsertId(result, metadata);
  temporaryRecords.sessionIds.push(sessionId);
  return sessionId;
}

async function globalStateFingerprint() {
  const counts = {
    users: Number(
      (await queryRows("SELECT COUNT(*) AS count FROM users"))[0].count,
    ),
    roles: Number(
      (await queryRows("SELECT COUNT(*) AS count FROM roles"))[0].count,
    ),
    staff: Number(
      (await queryRows("SELECT COUNT(*) AS count FROM staff"))[0].count,
    ),
    sessions: Number(
      (await queryRows("SELECT COUNT(*) AS count FROM auth_sessions"))[0].count,
    ),
    unrevokedSessions: Number(
      (
        await queryRows(
          "SELECT COUNT(*) AS count FROM auth_sessions WHERE revoked_at IS NULL",
        )
      )[0].count,
    ),
  };

  const userRows = await queryRows(
    `SELECT user_id, auth_version, password_hash, status
     FROM users ORDER BY user_id`,
  );
  const sessionRows = await queryRows(
    `SELECT session_id, token_hash, token_family, revoked_at
     FROM auth_sessions ORDER BY session_id`,
  );

  return {
    ...counts,
    accounts: userRows.map((row) =>
      [row.user_id, row.auth_version, row.password_hash, row.status].join(":"),
    ),
    sessionRows: sessionRows.map((row) =>
      [
        row.session_id,
        row.token_hash,
        row.token_family,
        row.revoked_at === null
          ? "unrevoked"
          : new Date(row.revoked_at).toISOString(),
      ].join(":"),
    ),
  };
}

async function cleanupTemporaryRecords() {
  await assertTestDatabase();
  const tables = await tableNames();

  if (
    !["auth_sessions", "staff", "users"].every((name) => tables.includes(name))
  ) {
    return;
  }

  const userIds = [
    temporaryRecords.userId,
    ...temporaryRecords.additionalUserIds,
  ].filter(Boolean);

  for (const userId of userIds) {
    await sequelize.query("DELETE FROM auth_sessions WHERE user_id = :userId", {
      replacements: { userId },
    });
    await sequelize.query("DELETE FROM staff WHERE user_id = :userId", {
      replacements: { userId },
    });
  }

  for (const staffId of temporaryRecords.staffIds) {
    await sequelize.query("DELETE FROM staff WHERE staff_id = :staffId", {
      replacements: { staffId },
    });
  }

  for (const userId of userIds) {
    await sequelize.query("DELETE FROM users WHERE user_id = :userId", {
      replacements: { userId },
    });
  }
}

test("database migrations and constraints", { timeout: 60000 }, async (t) => {
  await sequelize.authenticate();

  try {
    await assertTestDatabase();
    await assertTestDatabaseCollation();

    await t.test("starts with an empty disposable test database", async () => {
      assert.deepEqual(await tableNames(), []);
    });

    await assertTestDatabase();
    runCli("db:migrate", "--env", "test");

    await t.test("applies all migrations to the test database", async () => {
      const migrations = await queryRows(
        "SELECT name FROM SequelizeMeta ORDER BY name",
      );
      assert.deepEqual(
        migrations.map((migration) => migration.name),
        migrationNames,
      );
      const tables = await tableNames();
      assert.deepEqual(
        expectedSchemaTables.every((name) => tables.includes(name)),
        true,
      );
    });

    await t.test(
      "uses the project UTF-8 collation while retaining binary token columns",
      async () => {
        await assertApplicationCollations();
      },
    );

    await t.test(
      "creates all Staff columns with nullable compensation and image fields",
      async () => {
        const columns = await queryRows(
          `SELECT column_name, column_type, is_nullable
         FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'staff'
         ORDER BY ordinal_position`,
        );
        assert.deepEqual(columns.map(normalizeStaffColumnMetadata), [
          {
            COLUMN_NAME: "staff_id",
            COLUMN_TYPE: "int unsigned",
            IS_NULLABLE: "NO",
          },
          {
            COLUMN_NAME: "user_id",
            COLUMN_TYPE: "int unsigned",
            IS_NULLABLE: "YES",
          },
          {
            COLUMN_NAME: "full_name",
            COLUMN_TYPE: "varchar(150)",
            IS_NULLABLE: "NO",
          },
          {
            COLUMN_NAME: "phone",
            COLUMN_TYPE: "varchar(30)",
            IS_NULLABLE: "YES",
          },
          {
            COLUMN_NAME: "contact_email",
            COLUMN_TYPE: "varchar(254)",
            IS_NULLABLE: "YES",
          },
          {
            COLUMN_NAME: "position",
            COLUMN_TYPE: "varchar(100)",
            IS_NULLABLE: "YES",
          },
          { COLUMN_NAME: "hire_date", COLUMN_TYPE: "date", IS_NULLABLE: "YES" },
          {
            COLUMN_NAME: "salary_type",
            COLUMN_TYPE: "enum('monthly','daily','hourly')",
            IS_NULLABLE: "YES",
          },
          {
            COLUMN_NAME: "base_salary",
            COLUMN_TYPE: "decimal(12,2)",
            IS_NULLABLE: "YES",
          },
          {
            COLUMN_NAME: "image",
            COLUMN_TYPE: "varchar(255)",
            IS_NULLABLE: "YES",
          },
          {
            COLUMN_NAME: "status",
            COLUMN_TYPE: "varchar(20)",
            IS_NULLABLE: "NO",
          },
          {
            COLUMN_NAME: "created_at",
            COLUMN_TYPE: "datetime(3)",
            IS_NULLABLE: "NO",
          },
          {
            COLUMN_NAME: "updated_at",
            COLUMN_TYPE: "datetime(3)",
            IS_NULLABLE: "NO",
          },
        ]);
      },
    );

    await assertTestDatabase();
    runCli("db:seed:all", "--env", "test");

    await t.test("initializes system roles without duplicates", async () => {
      const roles = await queryRows(
        "SELECT name FROM roles WHERE name IN (:systemRoles) ORDER BY name",
        { systemRoles },
      );
      assert.deepEqual(
        roles.map((role) => role.name),
        [...systemRoles].sort(),
      );

      const roleSeeder = require("../src/database/seeders/20261202000004-initialize-system-roles");
      await roleSeeder.up(sequelize.getQueryInterface());

      const counts = await queryRows(
        `SELECT name, COUNT(*) AS count
         FROM roles
         WHERE name IN (:systemRoles)
         GROUP BY name`,
        { systemRoles },
      );
      assert.deepEqual(
        counts.map((role) => Number(role.count)).sort(),
        [1, 1, 1, 1],
      );
    });

    const adminRole = (
      await queryRows("SELECT role_id FROM roles WHERE name = :name", {
        name: "Admin",
      })
    )[0];
    let compensationStaffId;

    await t.test("enforces role and user constraints", async () => {
      await expectRejected(
        sequelize.query("INSERT INTO roles (name) VALUES (:name)", {
          replacements: { name: "Admin" },
        }),
      );

      const email = nextEmail();
      temporaryRecords.userId = await insertUser({
        roleId: adminRole.role_id,
        email,
      });

      await expectRejected(
        insertUser({ roleId: adminRole.role_id, email: email.toUpperCase() }),
      );
      await expectRejected(
        insertUser({ roleId: 4294967295, email: nextEmail() }),
      );
      await expectRejected(
        insertUser({
          roleId: adminRole.role_id,
          email: nextEmail(),
          status: "Pending",
        }),
      );
      await expectRejected(
        insertUser({
          roleId: adminRole.role_id,
          email: nextEmail(),
          status: "active",
        }),
      );
      await expectRejected(
        sequelize.query("DELETE FROM roles WHERE role_id = :roleId", {
          replacements: { roleId: adminRole.role_id },
        }),
      );
    });

    await t.test("enforces staff constraints", async () => {
      await insertStaff({ fullName: "Database Test Staff One" });
      await insertStaff({ fullName: "Database Test Staff Two" });
      await insertStaff({
        userId: temporaryRecords.userId,
        fullName: "Database Test Linked Staff",
      });

      await expectRejected(
        insertStaff({
          userId: temporaryRecords.userId,
          fullName: "Database Test Duplicate Staff",
        }),
      );
      await expectRejected(
        insertStaff({
          userId: 4294967295,
          fullName: "Database Test Invalid Staff",
        }),
      );
      await expectRejected(
        insertStaff({
          fullName: "Database Test Invalid Status Staff",
          status: "active",
        }),
      );
    });

    await t.test(
      "enforces unique non-null Staff contact information while allowing duplicate names and nulls",
      async () => {
        await insertStaff({
          fullName: "Duplicate Name",
          phone: "09123456789",
          image: null,
        });
        await expectRejected(
          insertStaff({
            fullName: "Duplicate Name",
            phone: "09123456789",
          }),
        );
        await insertStaff({ fullName: "Duplicate Name" });
        await insertStaff({ fullName: "Duplicate Name" });

        await insertStaff({
          fullName: "Contact Email One",
          image: null,
        });
        const firstContactStaffId = temporaryRecords.staffIds.at(-1);
        await sequelize.query(
          "UPDATE staff SET contact_email = :contactEmail WHERE staff_id = :staffId",
          {
            replacements: {
              contactEmail: "contact-duplicate@example.test",
              staffId: firstContactStaffId,
            },
          },
        );
        await expectRejected(
          sequelize.query(
            `INSERT INTO staff (full_name, contact_email, status)
         VALUES (:fullName, :contactEmail, 'Active')`,
            {
              replacements: {
                fullName: "Contact Email Two",
                contactEmail: "CONTACT-DUPLICATE@example.test",
              },
            },
          ),
        );
        await sequelize.query(
          "UPDATE staff SET status = :status WHERE staff_id = :staffId",
          {
            replacements: { status: "Inactive", staffId: firstContactStaffId },
          },
        );
        await expectRejected(
          sequelize.query(
            `INSERT INTO staff (full_name, contact_email, status)
         VALUES (:fullName, :contactEmail, 'Active')`,
            {
              replacements: {
                fullName: "Contact Email Three",
                contactEmail: "contact-duplicate@example.test",
              },
            },
          ),
        );
        await sequelize.query(
          "UPDATE staff SET full_name = :fullName WHERE staff_id = :staffId",
          {
            replacements: {
              fullName: "Contact Email One Updated",
              staffId: firstContactStaffId,
            },
          },
        );
      },
    );

    await t.test(
      "maps Staff contact conflicts, preserves self-updates, and rolls back a new account creation",
      async () => {
        const firstStaffId = await insertStaff({
          fullName: "Service Contact One",
          phone: "09111111111",
          contactEmail: "service-one@example.test",
        });
        const secondStaffId = await insertStaff({
          fullName: "Service Contact Two",
          phone: "09222222222",
          contactEmail: "service-two@example.test",
        });
        const unchanged = await updateStaff(
          firstStaffId,
          {
            fullName: "Service Contact One Updated",
            phone: "09111111111",
            contactEmail: "service-one@example.test",
            position: null,
            hireDate: null,
            salaryType: null,
            baseSalary: null,
          },
          { models: databaseModels },
        );
        assert.equal(unchanged.phone, "09111111111");

        await assert.rejects(
          () =>
            updateStaff(
              secondStaffId,
              {
                fullName: "Service Contact Two",
                phone: "09111111111",
                contactEmail: "service-two@example.test",
                position: null,
                hireDate: null,
                salaryType: null,
                baseSalary: null,
              },
              { models: databaseModels },
            ),
          { code: "STAFF_PHONE_ALREADY_EXISTS" },
        );

        const accountEmail = nextEmail();
        await assert.rejects(
          () =>
            createStaff(
              {
                fullName: "Rollback Contact Conflict",
                phone: null,
                contactEmail: "service-one@example.test",
                position: null,
                hireDate: null,
                salaryType: null,
                baseSalary: null,
                account: {
                  mode: "new",
                  email: accountEmail,
                  password: "database-test-password",
                  role: "Trainer",
                },
              },
              { models: databaseModels },
            ),
          { code: "STAFF_CONTACT_EMAIL_ALREADY_EXISTS" },
        );
        assert.deepEqual(
          await queryRows("SELECT user_id FROM users WHERE email = :email", {
            email: accountEmail,
          }),
          [],
        );
      },
    );

    await t.test(
      "allows only one concurrent Staff phone creation and contact update",
      async () => {
        const connectionA = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
        const connectionB = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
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
            createStaff(
              {
                fullName: "Concurrent Phone One",
                phone: "09333333333",
                contactEmail: null,
                position: null,
                hireDate: null,
                salaryType: null,
                baseSalary: null,
                account: { mode: "none" },
              },
              { models: modelsA },
            ),
            createStaff(
              {
                fullName: "Concurrent Phone Two",
                phone: "09333333333",
                contactEmail: null,
                position: null,
                hireDate: null,
                salaryType: null,
                baseSalary: null,
                account: { mode: "none" },
              },
              { models: modelsB },
            ),
          ]);
          assert.equal(
            created.filter((result) => result.status === "fulfilled").length,
            1,
          );
          assert.equal(
            created.filter((result) => result.status === "rejected")[0].reason
              .code,
            "STAFF_PHONE_ALREADY_EXISTS",
          );
          temporaryRecords.staffIds.push(
            created.find((result) => result.status === "fulfilled").value
              .staffId,
          );

          const firstStaffId = await insertStaff({
            fullName: "Concurrent Update One",
            contactEmail: "update-one@example.test",
          });
          const secondStaffId = await insertStaff({
            fullName: "Concurrent Update Two",
            contactEmail: "update-two@example.test",
          });
          const values = (fullName) => ({
            fullName,
            phone: null,
            contactEmail: "shared-update@example.test",
            position: null,
            hireDate: null,
            salaryType: null,
            baseSalary: null,
          });
          const updated = await Promise.allSettled([
            updateStaff(firstStaffId, values("Concurrent Update One"), {
              models: modelsA,
            }),
            updateStaff(secondStaffId, values("Concurrent Update Two"), {
              models: modelsB,
            }),
          ]);
          assert.equal(
            updated.filter((result) => result.status === "fulfilled").length,
            1,
          );
          assert.equal(
            updated.filter((result) => result.status === "rejected")[0].reason
              .code,
            "STAFF_CONTACT_EMAIL_ALREADY_EXISTS",
          );
        } finally {
          await Promise.all([connectionA.close(), connectionB.close()]);
        }
      },
    );

    await t.test(
      "enforces staff salary pairs, allowed rates, precision, and non-negative values",
      async () => {
        compensationStaffId = await insertStaff({
          fullName: "Database Test Monthly Salary Staff",
          salaryType: "monthly",
          baseSalary: "12345.67",
          image: "staff/monthly.png",
        });
        await insertStaff({
          fullName: "Database Test Daily Salary Staff",
          salaryType: "daily",
          baseSalary: "250.50",
        });
        await insertStaff({
          fullName: "Database Test Hourly Salary Staff",
          salaryType: "hourly",
          baseSalary: "15.75",
        });

        const stored = (
          await queryRows(
            "SELECT salary_type, base_salary, image FROM staff WHERE staff_id = :staffId",
            { staffId: compensationStaffId },
          )
        )[0];
        assert.deepEqual(stored, {
          salary_type: "monthly",
          base_salary: "12345.67",
          image: "staff/monthly.png",
        });

        await expectRejected(
          insertStaff({
            fullName: "Database Test Negative Salary Staff",
            salaryType: "daily",
            baseSalary: "-1.00",
          }),
        );
        await expectRejected(
          insertStaff({
            fullName: "Database Test Missing Salary Type Staff",
            baseSalary: "1.00",
          }),
        );
        await expectRejected(
          insertStaff({
            fullName: "Database Test Missing Base Salary Staff",
            salaryType: "hourly",
          }),
        );
      },
    );

    await t.test(
      "persists and clears staff salary values through the service without changing image references",
      async () => {
        const staffId = await insertStaff({
          fullName: "Database Test Salary Service Staff",
          image: "staff/existing-image.png",
        });
        const salary = await updateStaff(
          staffId,
          {
            fullName: "Database Test Salary Service Staff",
            phone: null,
            contactEmail: null,
            position: null,
            hireDate: null,
            salaryType: "hourly",
            baseSalary: "19.50",
          },
          { models: databaseModels },
        );
        assert.equal(salary.salaryType, "hourly");
        assert.equal(salary.baseSalary, "19.50");
        assert.equal(salary.image, "staff/existing-image.png");

        const cleared = await updateStaff(
          staffId,
          {
            fullName: "Database Test Salary Service Staff",
            phone: null,
            contactEmail: null,
            position: null,
            hireDate: null,
            salaryType: null,
            baseSalary: null,
          },
          { models: databaseModels },
        );
        assert.equal(cleared.salaryType, null);
        assert.equal(cleared.baseSalary, null);
        assert.equal(cleared.image, "staff/existing-image.png");

        const persisted = (
          await queryRows(
            "SELECT salary_type, base_salary, image FROM staff WHERE staff_id = :staffId",
            { staffId },
          )
        )[0];
        assert.deepEqual(persisted, {
          salary_type: null,
          base_salary: null,
          image: "staff/existing-image.png",
        });
      },
    );

    await t.test(
      "persists and deletes private Staff image references through MySQL transactions",
      async () => {
        const storageDirectory = await fs.mkdtemp(
          path.join(os.tmpdir(), "otm-gym-db-images-"),
        );
        const staffId = await insertStaff({
          fullName: "Database Test Image Staff",
        });
        const image = await sharp({
          create: { width: 8, height: 8, channels: 3, background: "#336699" },
        })
          .png()
          .toBuffer();
        try {
          const uploaded = await uploadStaffImage(
            staffId,
            { buffer: image },
            {
              models: databaseModels,
              storageDirectory,
            },
          );
          assert.match(uploaded.image, /^[0-9a-f-]+\.webp$/i);
          const persisted = (
            await queryRows(
              "SELECT image FROM staff WHERE staff_id = :staffId",
              { staffId },
            )
          )[0];
          assert.equal(persisted.image, uploaded.image);
          await fs.access(path.join(storageDirectory, uploaded.image));

          await deleteStaffImage(staffId, {
            models: databaseModels,
            storageDirectory,
          });
          assert.equal(
            (
              await queryRows(
                "SELECT image FROM staff WHERE staff_id = :staffId",
                { staffId },
              )
            )[0].image,
            null,
          );
          await assert.rejects(() =>
            fs.access(path.join(storageDirectory, uploaded.image)),
          );
        } finally {
          await fs.rm(storageDirectory, { recursive: true, force: true });
        }
      },
    );

    await t.test(
      "serializes concurrent replacements so the final image reference and file stay consistent",
      async () => {
        const storageDirectory = await fs.mkdtemp(
          path.join(os.tmpdir(), "otm-gym-db-image-replace-"),
        );
        const staffId = await insertStaff({
          fullName: "Database Test Concurrent Image Replacement",
          salaryType: "monthly",
          baseSalary: "12345.67",
        });
        const firstImage = await sharp({
          create: { width: 8, height: 8, channels: 3, background: "#336699" },
        })
          .png()
          .toBuffer();
        const secondImage = await sharp({
          create: { width: 9, height: 9, channels: 3, background: "#993366" },
        })
          .png()
          .toBuffer();
        const connectionA = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
        const connectionB = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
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
          const first = uploadStaffImage(
            staffId,
            { buffer: firstImage },
            { models: modelsA, storageDirectory },
          );
          await firstStaffLocked.promise;
          const second = uploadStaffImage(
            staffId,
            { buffer: secondImage },
            { models: modelsB, storageDirectory },
          );
          allowFirstToCommit.resolve();
          const [firstResult, secondResult] = await Promise.all([
            first,
            second,
          ]);
          const persisted = (
            await queryRows(
              "SELECT image, salary_type, base_salary, status FROM staff WHERE staff_id = :staffId",
              { staffId },
            )
          )[0];
          assert.equal(persisted.image, secondResult.image);
          assert.notEqual(firstResult.image, secondResult.image);
          assert.equal(persisted.salary_type, "monthly");
          assert.equal(persisted.base_salary, "12345.67");
          assert.equal(persisted.status, "Active");
          await fs.access(path.join(storageDirectory, persisted.image));
          assert.deepEqual(await fs.readdir(storageDirectory), [
            persisted.image,
          ]);
        } finally {
          await Promise.all([connectionA.close(), connectionB.close()]);
          await fs.rm(storageDirectory, { recursive: true, force: true });
        }
      },
    );

    await t.test(
      "serializes an image replacement and deletion without leaving a stale reference or file",
      async () => {
        const storageDirectory = await fs.mkdtemp(
          path.join(os.tmpdir(), "otm-gym-db-image-delete-"),
        );
        const staffId = await insertStaff({
          fullName: "Database Test Concurrent Image Deletion",
          salaryType: "hourly",
          baseSalary: "99.50",
        });
        const initialImage = await sharp({
          create: { width: 8, height: 8, channels: 3, background: "#336699" },
        })
          .png()
          .toBuffer();
        const replacementImage = await sharp({
          create: { width: 10, height: 10, channels: 3, background: "#663399" },
        })
          .png()
          .toBuffer();
        await uploadStaffImage(
          staffId,
          { buffer: initialImage },
          { models: databaseModels, storageDirectory },
        );
        const connectionA = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
        const connectionB = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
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
          const replacement = uploadStaffImage(
            staffId,
            { buffer: replacementImage },
            { models: modelsA, storageDirectory },
          );
          await firstStaffLocked.promise;
          const deletion = deleteStaffImage(staffId, {
            models: modelsB,
            storageDirectory,
          });
          allowFirstToCommit.resolve();
          await Promise.all([replacement, deletion]);
          const persisted = (
            await queryRows(
              "SELECT image, salary_type, base_salary, status FROM staff WHERE staff_id = :staffId",
              { staffId },
            )
          )[0];
          assert.equal(persisted.image, null);
          assert.equal(persisted.salary_type, "hourly");
          assert.equal(persisted.base_salary, "99.50");
          assert.equal(persisted.status, "Active");
          assert.deepEqual(await fs.readdir(storageDirectory), []);
        } finally {
          await Promise.all([connectionA.close(), connectionB.close()]);
          await fs.rm(storageDirectory, { recursive: true, force: true });
        }
      },
    );

    await t.test(
      "lists only eligible unlinked accounts with joined counts and pagination",
      async () => {
        const roleRows = await queryRows(
          "SELECT role_id, name FROM roles WHERE name IN (:systemRoles)",
          { systemRoles },
        );
        const roleIds = Object.fromEntries(
          roleRows.map((role) => [role.name, role.role_id]),
        );

        const eligibleReceptionistId = await insertUser({
          roleId: roleIds.Receptionist,
          email: nextEmail(),
        });
        const eligibleTrainerId = await insertUser({
          roleId: roleIds.Trainer,
          email: nextEmail(),
        });
        const inactiveAccountId = await insertUser({
          roleId: roleIds.Accountant,
          email: nextEmail(),
          status: "Inactive",
        });
        const linkedAccountId = await insertUser({
          roleId: roleIds.Accountant,
          email: nextEmail(),
        });
        temporaryRecords.additionalUserIds.push(
          eligibleReceptionistId,
          eligibleTrainerId,
          inactiveAccountId,
          linkedAccountId,
        );
        await insertStaff({
          userId: linkedAccountId,
          status: "Inactive",
          fullName: "Database Test Inactive Linked Staff",
        });

        const firstPage = await listUnlinkedUsers(
          { page: 1, limit: 1 },
          {
            models: databaseModels,
          },
        );
        const secondPage = await listUnlinkedUsers(
          { page: 2, limit: 1 },
          {
            models: databaseModels,
          },
        );

        assert.equal(firstPage.pagination.total, 2);
        assert.equal(firstPage.pagination.totalPages, 2);
        assert.deepEqual(
          firstPage.users.map((user) => user.userId),
          [eligibleReceptionistId],
        );
        assert.deepEqual(
          secondPage.users.map((user) => user.userId),
          [eligibleTrainerId],
        );
        assert.equal(firstPage.users[0].role.name, "Receptionist");
        assert.equal(JSON.stringify(firstPage).includes("passwordHash"), false);
        assert.equal(JSON.stringify(firstPage).includes("authVersion"), false);
      },
    );

    await t.test(
      "changes an ordinary linked staff account role without changing either status",
      async () => {
        const roleRows = await queryRows(
          "SELECT role_id, name FROM roles WHERE name IN (:roles)",
          { roles: ["Receptionist", "Accountant"] },
        );
        const roleIds = Object.fromEntries(
          roleRows.map((role) => [role.name, role.role_id]),
        );
        const targetUserId = await insertUser({
          roleId: roleIds.Receptionist,
          email: nextEmail(),
          status: "Inactive",
        });
        temporaryRecords.additionalUserIds.push(targetUserId);
        const targetStaffId = await insertStaff({
          userId: targetUserId,
          status: "Inactive",
          fullName: "Database Test Role Change Staff",
        });

        const updated = await changeStaffRole(
          targetStaffId,
          "Accountant",
          temporaryRecords.userId,
          {
            models: databaseModels,
          },
        );
        const persisted = (
          await queryRows(
            `SELECT users.role_id, users.auth_version, users.status AS user_status, staff.status AS staff_status
         FROM users INNER JOIN staff ON staff.user_id = users.user_id
         WHERE users.user_id = :userId`,
            { userId: targetUserId },
          )
        )[0];

        assert.equal(updated.user.role.name, "Accountant");
        assert.equal(persisted.role_id, roleIds.Accountant);
        assert.equal(persisted.auth_version, 0);
        assert.equal(persisted.user_status, "Inactive");
        assert.equal(persisted.staff_status, "Inactive");
      },
    );

    await t.test(
      "assigns a new ordinary account atomically to active unlinked staff",
      async () => {
        const staffId = await insertStaff({
          fullName: "Database Test Account Assignment Staff",
        });
        const assigned = await assignStaffAccount(
          staffId,
          {
            mode: "new",
            email: nextEmail(),
            password: "database-test-password",
            role: "Trainer",
          },
          temporaryRecords.userId,
          { models: databaseModels },
        );
        temporaryRecords.additionalUserIds.push(assigned.user.userId);
        const persisted = (
          await queryRows(
            "SELECT user_id FROM staff WHERE staff_id = :staffId",
            { staffId },
          )
        )[0];
        assert.equal(persisted.user_id, assigned.user.userId);
        assert.equal(assigned.user.role.name, "Trainer");
      },
    );

    await t.test(
      "assigns an existing eligible ordinary account to active staff",
      async () => {
        const trainerRole = (
          await queryRows("SELECT role_id FROM roles WHERE name = :name", {
            name: "Trainer",
          })
        )[0];
        const selectedUserId = await insertUser({
          roleId: trainerRole.role_id,
          email: nextEmail(),
        });
        temporaryRecords.additionalUserIds.push(selectedUserId);
        const staffId = await insertStaff({
          fullName: "Database Test Existing Account Assignment Staff",
        });

        const assigned = await assignStaffAccount(
          staffId,
          { mode: "existing", userId: selectedUserId },
          temporaryRecords.userId,
          {
            models: databaseModels,
          },
        );
        const persisted = (
          await queryRows(
            "SELECT user_id FROM staff WHERE staff_id = :staffId",
            { staffId },
          )
        )[0];
        assert.equal(assigned.user.userId, selectedUserId);
        assert.equal(persisted.user_id, selectedUserId);
      },
    );

    await t.test(
      "allows only one concurrent link for the same existing account",
      async () => {
        const trainerRole = (
          await queryRows("SELECT role_id FROM roles WHERE name = :name", {
            name: "Trainer",
          })
        )[0];
        const selectedUserId = await insertUser({
          roleId: trainerRole.role_id,
          email: nextEmail(),
        });
        temporaryRecords.additionalUserIds.push(selectedUserId);
        const firstStaffId = await insertStaff({
          fullName: "Database Test Concurrent Assignment One",
        });
        const secondStaffId = await insertStaff({
          fullName: "Database Test Concurrent Assignment Two",
        });
        const connectionA = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
        const connectionB = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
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
          const first = assignStaffAccount(
            firstStaffId,
            { mode: "existing", userId: selectedUserId },
            temporaryRecords.userId,
            { models: modelsA },
          );
          await firstUsersLocked.promise;
          const second = assignStaffAccount(
            secondStaffId,
            { mode: "existing", userId: selectedUserId },
            temporaryRecords.userId,
            { models: modelsB },
          );
          allowFirstToContinue.resolve();
          const results = await Promise.allSettled([first, second]);
          assert.equal(results[0].status, "fulfilled");
          assert.equal(results[1].status, "rejected");
          assert.ok(
            results[1].reason instanceof StaffAccountAssignmentConflictError ||
              results[1].reason.code === "ACCOUNT_ALREADY_LINKED",
          );
        } finally {
          await Promise.all([connectionA.close(), connectionB.close()]);
        }

        const links = await queryRows(
          "SELECT staff_id FROM staff WHERE user_id = :userId",
          { userId: selectedUserId },
        );
        assert.equal(links.length, 1);
      },
    );

    await t.test(
      "rolls back a new account when linking it to staff fails",
      async () => {
        const staffId = await insertStaff({
          fullName: "Database Test Account Assignment Rollback Staff",
        });
        const email = nextEmail();
        const failingStaff = Object.create(databaseModels.Staff);
        failingStaff.findByPk = databaseModels.Staff.findByPk.bind(
          databaseModels.Staff,
        );
        failingStaff.findAll = async (...arguments_) => {
          const rows = await databaseModels.Staff.findAll(...arguments_);
          for (const row of rows) {
            if (row.staffId === staffId) {
              row.update = async () => {
                throw new Error("forced staff-link failure");
              };
            }
          }
          return rows;
        };
        const failingModels = { ...databaseModels, Staff: failingStaff };

        await assert.rejects(
          () =>
            assignStaffAccount(
              staffId,
              {
                mode: "new",
                email,
                password: "database-test-password",
                role: "Trainer",
              },
              temporaryRecords.userId,
              { models: failingModels },
            ),
          StaffAccountAssignmentUnavailableError,
        );
        const users = await queryRows(
          "SELECT user_id FROM users WHERE email = :email",
          { email },
        );
        assert.deepEqual(users, []);
      },
    );

    await t.test(
      "fails safely when assignment links staff during a status-change transaction",
      async () => {
        const trainerRole = (
          await queryRows("SELECT role_id FROM roles WHERE name = :name", {
            name: "Trainer",
          })
        )[0];
        const selectedUserId = await insertUser({
          roleId: trainerRole.role_id,
          email: nextEmail(),
        });
        temporaryRecords.additionalUserIds.push(selectedUserId);
        const staffId = await insertStaff({
          fullName: "Database Test Assignment Status Race Staff",
        });
        const connectionA = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
        const connectionB = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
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
          const assignment = assignStaffAccount(
            staffId,
            { mode: "existing", userId: selectedUserId },
            temporaryRecords.userId,
            { models: modelsA },
          );
          await firstUsersLocked.promise;
          const statusChange = changeStaffStatus(
            staffId,
            "Inactive",
            temporaryRecords.userId,
            { models: modelsB },
          );
          await statusPreflightComplete.promise;
          allowFirstToContinue.resolve();
          const results = await Promise.allSettled([assignment, statusChange]);
          assert.equal(results[0].status, "fulfilled");
          assert.equal(results[1].status, "rejected");
          assert.ok(
            results[1].reason instanceof StaffStatusChangeUnavailableError,
          );
        } finally {
          await Promise.all([connectionA.close(), connectionB.close()]);
        }

        const persisted = (
          await queryRows(
            `SELECT staff.status AS staff_status, users.user_id, users.auth_version
         FROM staff INNER JOIN users ON users.user_id = staff.user_id
         WHERE staff.staff_id = :staffId`,
            { staffId },
          )
        )[0];
        assert.equal(persisted.staff_status, "Active");
        assert.equal(persisted.user_id, selectedUserId);
        assert.equal(persisted.auth_version, 0);
      },
    );

    await t.test(
      "deactivates and reactivates ordinary staff without changing the account status",
      async () => {
        const roleRows = await queryRows(
          "SELECT role_id, name FROM roles WHERE name = :name",
          { name: "Trainer" },
        );
        const targetUserId = await insertUser({
          roleId: roleRows[0].role_id,
          email: nextEmail(),
        });
        temporaryRecords.additionalUserIds.push(targetUserId);
        const targetStaffId = await insertStaff({
          userId: targetUserId,
          fullName: "Database Test Employment Lifecycle Staff",
        });
        await insertSession({
          userId: targetUserId,
          tokenHash: nextTokenHash(),
          tokenFamily: nextTokenFamily(),
        });

        await changeStaffStatus(
          targetStaffId,
          "Inactive",
          temporaryRecords.userId,
          { models: databaseModels },
        );
        let persisted = (
          await queryRows(
            `SELECT users.status AS user_status, users.auth_version, staff.status AS staff_status,
                (SELECT COUNT(*) FROM auth_sessions WHERE user_id = users.user_id AND revoked_at IS NULL) AS active_sessions
         FROM users INNER JOIN staff ON staff.user_id = users.user_id
         WHERE users.user_id = :userId`,
            { userId: targetUserId },
          )
        )[0];
        assert.equal(persisted.user_status, "Active");
        assert.equal(persisted.staff_status, "Inactive");
        assert.equal(persisted.auth_version, 1);
        assert.equal(Number(persisted.active_sessions), 0);

        await changeStaffStatus(
          targetStaffId,
          "Active",
          temporaryRecords.userId,
          { models: databaseModels },
        );
        persisted = (
          await queryRows(
            `SELECT users.status AS user_status, users.auth_version, staff.status AS staff_status,
                (SELECT COUNT(*) FROM auth_sessions WHERE user_id = users.user_id AND revoked_at IS NULL) AS active_sessions
         FROM users INNER JOIN staff ON staff.user_id = users.user_id
         WHERE users.user_id = :userId`,
            { userId: targetUserId },
          )
        )[0];
        assert.equal(persisted.user_status, "Active");
        assert.equal(persisted.staff_status, "Active");
        assert.equal(persisted.auth_version, 1);
        assert.equal(Number(persisted.active_sessions), 0);
      },
    );

    await t.test(
      "rolls back employment deactivation when session revocation fails",
      async () => {
        const trainerRole = (
          await queryRows("SELECT role_id FROM roles WHERE name = :name", {
            name: "Trainer",
          })
        )[0];
        const targetUserId = await insertUser({
          roleId: trainerRole.role_id,
          email: nextEmail(),
        });
        temporaryRecords.additionalUserIds.push(targetUserId);
        const targetStaffId = await insertStaff({
          userId: targetUserId,
          fullName: "Database Test Rollback Staff",
        });
        await insertSession({
          userId: targetUserId,
          tokenHash: nextTokenHash(),
          tokenFamily: nextTokenFamily(),
        });
        const originalUpdate = databaseModels.AuthSession.update;
        databaseModels.AuthSession.update = async () => {
          throw new Error("forced session update failure");
        };
        try {
          await assert.rejects(
            () =>
              changeStaffStatus(
                targetStaffId,
                "Inactive",
                temporaryRecords.userId,
                { models: databaseModels },
              ),
            /Unable to change the staff status/,
          );
        } finally {
          databaseModels.AuthSession.update = originalUpdate;
        }
        const persisted = (
          await queryRows(
            `SELECT users.auth_version, staff.status AS staff_status,
                (SELECT COUNT(*) FROM auth_sessions WHERE user_id = users.user_id AND revoked_at IS NULL) AS active_sessions
         FROM users INNER JOIN staff ON staff.user_id = users.user_id
         WHERE users.user_id = :userId`,
            { userId: targetUserId },
          )
        )[0];
        assert.equal(persisted.auth_version, 0);
        assert.equal(persisted.staff_status, "Active");
        assert.equal(Number(persisted.active_sessions), 1);
      },
    );

    await t.test(
      "requires a fresh eligible login after staff reactivation",
      async () => {
        const trainerRole = (
          await queryRows("SELECT role_id FROM roles WHERE name = :name", {
            name: "Trainer",
          })
        )[0];
        const password = "database-test-password";
        const targetUserId = await insertUser({
          roleId: trainerRole.role_id,
          email: nextEmail(),
          passwordHash: await hashPassword(password),
        });
        temporaryRecords.additionalUserIds.push(targetUserId);
        const targetStaffId = await insertStaff({
          userId: targetUserId,
          fullName: "Database Test Authentication Lifecycle Staff",
        });
        const authConfig = {
          jwtSecret: "database-integration-test-signing-secret-32-bytes",
          jwtIssuer: "otm-gym-db-test",
          jwtAudience: "otm-gym-db-test-client",
          accessTokenLifetime: "15m",
          refreshTokenLifetimeSeconds: 604800,
          refreshCookie: {},
        };
        const firstLogin = await login(
          {
            email: (
              await queryRows(
                "SELECT email FROM users WHERE user_id = :userId",
                { userId: targetUserId },
              )
            )[0].email,
            password,
          },
          {
            models: databaseModels,
            authConfig,
          },
        );
        const oldClaims = verifyAccessToken(firstLogin.accessToken, authConfig);

        await changeStaffStatus(
          targetStaffId,
          "Inactive",
          temporaryRecords.userId,
          { models: databaseModels },
        );
        const invalidated = (
          await queryRows(
            `SELECT users.auth_version, auth_sessions.revoked_at
         FROM users INNER JOIN auth_sessions ON auth_sessions.user_id = users.user_id
         WHERE auth_sessions.token_hash = :tokenHash`,
            { tokenHash: hashRefreshToken(firstLogin.refreshToken) },
          )
        )[0];
        assert.equal(oldClaims.authVersion, 0);
        assert.equal(invalidated.auth_version, 1);
        assert.notEqual(invalidated.revoked_at, null);
        await assert.rejects(
          () =>
            login(
              { email: firstLogin.user.email, password },
              { models: databaseModels, authConfig },
            ),
          AuthenticationError,
        );

        await changeStaffStatus(
          targetStaffId,
          "Active",
          temporaryRecords.userId,
          { models: databaseModels },
        );
        const freshLogin = await login(
          { email: firstLogin.user.email, password },
          { models: databaseModels, authConfig },
        );
        assert.equal(freshLogin.user.userId, targetUserId);
        await sequelize.query(
          "UPDATE users SET status = :status WHERE user_id = :userId",
          {
            replacements: { status: "Inactive", userId: targetUserId },
          },
        );
        await assert.rejects(
          () =>
            login(
              { email: firstLogin.user.email, password },
              { models: databaseModels, authConfig },
            ),
          AuthenticationError,
        );
      },
    );

    await t.test(
      "serializes concurrent refreshes and commits replay-detection revocation",
      async () => {
        const { authConfig, loginResult, userId } =
          await createAuthenticationFixture();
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
          const firstRefresh = refresh(loginResult.refreshToken, {
            models: modelsA,
            authConfig,
          });
          await firstUserLocked.promise;
          const secondRefresh = refresh(loginResult.refreshToken, {
            models: modelsB,
            authConfig,
          });
          await secondUserLockAttempted.promise;
          allowFirstToCommit.resolve();
          const results = await Promise.allSettled([
            firstRefresh,
            secondRefresh,
          ]);

          assert.equal(results[0].status, "fulfilled");
          assert.equal(results[1].status, "rejected");
          assert.ok(results[1].reason instanceof RefreshAuthenticationError);
          const sessions = await queryRows(
            `SELECT revoked_at, replaced_by_session_id
           FROM auth_sessions WHERE user_id = :userId ORDER BY session_id`,
            { userId },
          );
          assert.equal(sessions.length, 2);
          assert.ok(sessions.every((session) => session.revoked_at !== null));
          assert.notEqual(sessions[0].replaced_by_session_id, null);
        } finally {
          await Promise.all([connectionA.close(), connectionB.close()]);
        }
      },
    );

    await t.test(
      "serializes refresh and logout so logout revokes the rotated session family",
      async () => {
        const { authConfig, loginResult, userId } =
          await createAuthenticationFixture();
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
          const refreshOperation = refresh(loginResult.refreshToken, {
            models: modelsA,
            authConfig,
          });
          await firstUserLocked.promise;
          const logoutOperation = logout(loginResult.refreshToken, {
            models: modelsB,
            authConfig,
          });
          await secondUserLockAttempted.promise;
          allowFirstToCommit.resolve();
          await Promise.all([refreshOperation, logoutOperation]);

          const sessions = await queryRows(
            `SELECT revoked_at FROM auth_sessions WHERE user_id = :userId`,
            { userId },
          );
          assert.equal(sessions.length, 2);
          assert.ok(sessions.every((session) => session.revoked_at !== null));
        } finally {
          await Promise.all([connectionA.close(), connectionB.close()]);
        }
      },
    );

    await t.test(
      "serializes logout and logout-all with complete revocation and one auth-version increment",
      async () => {
        const { authConfig, loginResult, userId } =
          await createAuthenticationFixture();
        await login(
          { email: loginResult.user.email, password: "database-test-password" },
          { models: databaseModels, authConfig },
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
          const logoutOperation = logout(loginResult.refreshToken, {
            models: modelsA,
            authConfig,
          });
          await firstUserLocked.promise;
          const logoutAllOperation = logoutAll(userId, {
            models: modelsB,
            authConfig,
          });
          await secondUserLockAttempted.promise;
          allowFirstToCommit.resolve();
          await Promise.all([logoutOperation, logoutAllOperation]);

          const user = (
            await queryRows(
              "SELECT auth_version FROM users WHERE user_id = :userId",
              { userId },
            )
          )[0];
          const activeSessions = (
            await queryRows(
              `SELECT COUNT(*) AS count FROM auth_sessions
           WHERE user_id = :userId AND revoked_at IS NULL`,
              { userId },
            )
          )[0];
          assert.equal(user.auth_version, 1);
          assert.equal(Number(activeSessions.count), 0);
        } finally {
          await Promise.all([connectionA.close(), connectionB.close()]);
        }
      },
    );

    await t.test(
      "serializes concurrent Admin deactivation across separate MySQL connections",
      async () => {
        const adminRole = (
          await queryRows("SELECT role_id FROM roles WHERE name = :name", {
            name: "Admin",
          })
        )[0];
        const firstAdminId = await insertUser({
          roleId: adminRole.role_id,
          email: nextEmail(),
        });
        const secondAdminId = await insertUser({
          roleId: adminRole.role_id,
          email: nextEmail(),
        });
        temporaryRecords.additionalUserIds.push(firstAdminId, secondAdminId);
        const adminEmails = await queryRows(
          "SELECT user_id, email FROM users WHERE user_id IN (:userIds) ORDER BY user_id",
          { userIds: [firstAdminId, secondAdminId] },
        );
        await sequelize.query(
          "UPDATE staff SET status = :status WHERE user_id = :userId",
          {
            replacements: {
              status: "Inactive",
              userId: temporaryRecords.userId,
            },
          },
        );

        const connectionA = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
        const connectionB = new Sequelize(
          testConfig.database,
          testConfig.username,
          testConfig.password,
          {
            host: testConfig.host,
            port: testConfig.port,
            dialect: testConfig.dialect,
            logging: false,
            dialectOptions: testConfig.dialectOptions,
          },
        );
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
          const first = changeAdminStatus(
            modelsA,
            adminEmails[0].email,
            "Inactive",
          );
          await firstUsersLocked.promise;
          const second = changeAdminStatus(
            modelsB,
            adminEmails[1].email,
            "Inactive",
          );
          allowFirstToContinue.resolve();
          const results = await Promise.allSettled([first, second]);
          assert.equal(results[0].status, "fulfilled");
          assert.equal(results[1].status, "rejected");
          assert.ok(results[1].reason instanceof AdminLifecycleConflictError);
        } finally {
          await Promise.all([connectionA.close(), connectionB.close()]);
        }

        const activeAdmins = await queryRows(
          `SELECT users.user_id
         FROM users LEFT JOIN staff ON staff.user_id = users.user_id
         WHERE users.role_id = :roleId AND users.status = 'Active'
           AND (staff.staff_id IS NULL OR staff.status = 'Active')`,
          { roleId: adminRole.role_id },
        );
        assert.equal(activeAdmins.length, 1);
      },
    );

    await t.test(
      "enforces auth session constraints and replacement behavior",
      async () => {
        const firstSessionId = await insertSession({
          userId: temporaryRecords.userId,
          tokenHash: nextTokenHash(),
          tokenFamily: nextTokenFamily(),
        });
        const duplicateHash = nextTokenHash();
        await insertSession({
          userId: temporaryRecords.userId,
          tokenHash: duplicateHash,
          tokenFamily: nextTokenFamily(),
        });
        await expectRejected(
          insertSession({
            userId: temporaryRecords.userId,
            tokenHash: duplicateHash,
            tokenFamily: nextTokenFamily(),
          }),
        );
        await expectRejected(
          insertSession({
            userId: 4294967295,
            tokenHash: nextTokenHash(),
            tokenFamily: nextTokenFamily(),
          }),
        );
        await expectRejected(
          insertSession({
            userId: temporaryRecords.userId,
            tokenHash: nextTokenHash(),
            tokenFamily: nextTokenFamily(),
            replacementId: 999999999999,
          }),
        );

        const replacementSessionId = await insertSession({
          userId: temporaryRecords.userId,
          tokenHash: nextTokenHash(),
          tokenFamily: nextTokenFamily(),
        });
        await sequelize.query(
          "UPDATE auth_sessions SET replaced_by_session_id = :replacementSessionId WHERE session_id = :sessionId",
          { replacements: { replacementSessionId, sessionId: firstSessionId } },
        );
        await sequelize.query(
          "DELETE FROM auth_sessions WHERE session_id = :sessionId",
          {
            replacements: { sessionId: replacementSessionId },
          },
        );

        const session = (
          await queryRows(
            "SELECT replaced_by_session_id FROM auth_sessions WHERE session_id = :sessionId",
            { sessionId: firstSessionId },
          )
        )[0];
        assert.equal(session.replaced_by_session_id, null);
      },
    );

    await t.test(
      "global revocation dry run performs no writes in the isolated test database",
      async () => {
        await validateConnection(sequelize, {
          database: testConfig.database,
          host: testConfig.host,
          port: testConfig.port,
          dialect: testConfig.dialect,
          username: testConfig.username,
        });

        const before = await globalStateFingerprint();
        const summary = await revokeAllSessions(
          createLifecycleModels(sequelize),
          { dryRun: true },
        );
        const after = await globalStateFingerprint();

        assert.deepEqual(after, before);
        assert.equal(summary.dryRun, true);
        assert.equal(summary.sessionsRevoked, 0);
        assert.equal(summary.authVersionsUpdated, 0);
        assert.equal(summary.unrevokedSessionsBefore, before.unrevokedSessions);
        assert.equal(summary.verified, null);
      },
    );

    await t.test(
      "global revocation revokes all unrevoked sessions without changing other records",
      async () => {
        const roleId = (
          await queryRows("SELECT role_id FROM roles WHERE name = :name", {
            name: "Receptionist",
          })
        )[0].role_id;
        const firstUserId = await insertUser({ roleId, email: nextEmail() });
        const secondUserId = await insertUser({ roleId, email: nextEmail() });
        temporaryRecords.additionalUserIds.push(firstUserId, secondUserId);

        const preservedTokenHash = nextTokenHash();
        const previousRevocation = new Date("2020-01-01T00:00:00.000Z");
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
              revokedAt: previousRevocation,
            },
          },
        );
        const preservedSession = (
          await queryRows(
            "SELECT session_id FROM auth_sessions WHERE token_hash = :tokenHash",
            { tokenHash: preservedTokenHash },
          )
        )[0];
        temporaryRecords.sessionIds.push(preservedSession.session_id);

        await insertSession({
          userId: firstUserId,
          tokenHash: nextTokenHash(),
          tokenFamily: nextTokenFamily(),
        });
        await insertSession({
          userId: secondUserId,
          tokenHash: nextTokenHash(),
          tokenFamily: nextTokenFamily(),
        });

        const before = await globalStateFingerprint();
        const beforeAccounts = await queryRows(
          "SELECT user_id, auth_version, password_hash, status FROM users ORDER BY user_id",
        );
        const beforeRoles = await queryRows(
          "SELECT role_id, name FROM roles ORDER BY role_id",
        );
        const beforeStaff = await queryRows(
          "SELECT staff_id, user_id, status FROM staff ORDER BY staff_id",
        );
        const unrevokedBefore = before.unrevokedSessions;

        const summary = await revokeAllSessions(
          createLifecycleModels(sequelize),
        );

        const after = await globalStateFingerprint();
        assert.equal(summary.verified, true);
        assert.equal(summary.sessionsRevoked, unrevokedBefore);
        assert.equal(summary.authVersionsUpdated, before.users);
        assert.deepEqual(
          [summary.usersBefore, summary.usersAfter],
          [before.users, after.users],
        );
        assert.deepEqual(
          [summary.rolesBefore, summary.rolesAfter],
          [before.roles, after.roles],
        );
        assert.deepEqual(
          [summary.staffBefore, summary.staffAfter],
          [before.staff, after.staff],
        );
        assert.deepEqual(
          [summary.sessionsBefore, summary.sessionsAfter],
          [before.sessions, after.sessions],
        );
        assert.deepEqual(
          [summary.unrevokedSessionsBefore, summary.unrevokedSessionsAfter],
          [unrevokedBefore, 0],
        );

        assert.equal(after.unrevokedSessions, 0);
        assert.equal(after.sessions, before.sessions);
        assert.equal(after.roles, before.roles);
        assert.equal(after.staff, before.staff);
        assert.deepEqual(
          await queryRows("SELECT role_id, name FROM roles ORDER BY role_id"),
          beforeRoles,
        );
        assert.deepEqual(
          await queryRows(
            "SELECT staff_id, user_id, status FROM staff ORDER BY staff_id",
          ),
          beforeStaff,
        );

        const afterAccounts = await queryRows(
          "SELECT user_id, auth_version, password_hash, status FROM users ORDER BY user_id",
        );
        assert.equal(afterAccounts.length, beforeAccounts.length);
        afterAccounts.forEach((row, index) => {
          assert.equal(row.user_id, beforeAccounts[index].user_id);
          assert.equal(
            row.auth_version,
            beforeAccounts[index].auth_version + 1,
          );
          assert.equal(row.password_hash, beforeAccounts[index].password_hash);
          assert.equal(row.status, beforeAccounts[index].status);
        });

        const preservedAfter = (
          await queryRows(
            `SELECT COUNT(*) AS count FROM auth_sessions
         WHERE session_id = :sessionId AND revoked_at = :revokedAt`,
            {
              sessionId: preservedSession.session_id,
              revokedAt: previousRevocation,
            },
          )
        )[0];
        assert.equal(Number(preservedAfter.count), 1);
      },
    );

    await cleanupTemporaryRecords();
    await assertTestDatabase();
    runCli("db:migrate:undo:all", "--env", "test");

    await t.test(
      "rolls back migrations in reverse dependency order",
      async () => {
        const migrations = await queryRows("SELECT name FROM SequelizeMeta");
        assert.deepEqual(migrations, []);
        const tables = await tableNames();
        assert.deepEqual(
          expectedSchemaTables.some((name) => tables.includes(name)),
          false,
        );
      },
    );

    await t.test(
      "safely resets seeder history before reapplying migrations",
      async () => {
        const seedHistory = await queryRows("SELECT name FROM SequelizeData");
        assert.deepEqual(
          seedHistory.map((seed) => seed.name),
          [seederName],
        );
        await assertTestDatabase();
        await sequelize.query("DELETE FROM SequelizeData WHERE name = :name", {
          replacements: { name: seederName },
        });
      },
    );

    await assertTestDatabase();
    runCli("db:migrate", "--env", "test");
    await assertTestDatabase();
    runCli("db:seed:all", "--env", "test");

    await t.test(
      "reapplies all migrations and initializes roles again",
      async () => {
        const migrations = await queryRows(
          "SELECT name FROM SequelizeMeta ORDER BY name",
        );
        assert.deepEqual(
          migrations.map((migration) => migration.name),
          migrationNames,
        );
        const staffColumns = await queryRows(
          `SELECT column_name
         FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'staff'
         ORDER BY ordinal_position`,
        );
        assert.deepEqual(
          staffColumns.map((column) =>
            String(getCaseInsensitive(column, "column_name")).toLowerCase(),
          ),
          [
            "staff_id",
            "user_id",
            "full_name",
            "phone",
            "contact_email",
            "position",
            "hire_date",
            "salary_type",
            "base_salary",
            "image",
            "status",
            "created_at",
            "updated_at",
          ],
        );
        const roles = await queryRows(
          "SELECT name FROM roles WHERE name IN (:systemRoles) ORDER BY name",
          { systemRoles },
        );
        assert.deepEqual(
          roles.map((role) => role.name),
          [...systemRoles].sort(),
        );
        await assertApplicationCollations();
      },
    );

    await assertTestDatabase();
    runCli("db:migrate:undo:all", "--env", "test");

    await t.test(
      "returns the disposable test database to an empty state",
      async () => {
        assert.deepEqual(await tableNames(), [
          "SequelizeData",
          "SequelizeMeta",
        ]);

        const seedHistory = await queryRows("SELECT name FROM SequelizeData");
        assert.deepEqual(
          seedHistory.map((seed) => seed.name),
          [seederName],
        );

        await assertTestDatabase();
        await sequelize.query("DROP TABLE SequelizeData");
        await sequelize.query("DROP TABLE SequelizeMeta");
        assert.deepEqual(await tableNames(), []);
      },
    );
  } finally {
    try {
      await cleanupTemporaryRecords();
    } finally {
      await Promise.all([sequelize.close(), databaseModels.sequelize.close()]);
    }
  }
});
