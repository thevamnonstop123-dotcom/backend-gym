# Database setup

Use this guide for local MySQL setup, schema changes, seed data, and the guarded integration suite. Run all commands from the repository root.

## Prerequisites

- MySQL 8.4.
- Node.js 24 LTS and installed backend dependencies. The project declares `>=24.0.0`; compatibility with later major Node.js releases has not been verified.
- A local development database named `otm_gym_dev`.
- A separate empty test database only when running `npm run test:db`.

```bash
npm ci
```

## Configure local environment

Create a local environment file without overwriting an existing one:

Linux/macOS terminal:

```bash
[ -e .env ] && echo ".env already exists; not overwritten." || cp .env.example .env
```

Windows PowerShell:

```powershell
if (Test-Path .env) { Write-Host '.env already exists; not overwritten.' } else { Copy-Item .env.example .env }
```

The application, Sequelize CLI, and connection-check script all load the same validated configuration. `.env.example` lists every supported variable; `.env` contains local values only. On Linux and macOS, the following is recommended to limit access to the owner, but it is not an application startup requirement:

```bash
chmod 600 .env
```

On Windows, retain the file in a user-private directory and review normal file-security settings before changing ACLs; do not copy a Unix `chmod` command or apply broad ACL changes blindly.

### Required database variables

| Variable | Purpose |
| --- | --- |
| `DB_HOST` | MySQL host. |
| `DB_PORT` | MySQL TCP port. |
| `DB_NAME` | Development database name. |
| `DB_SOCKET_PATH` | Optional development-only Unix socket, using an absolute path and loopback `DB_HOST`; omit or leave empty for TCP. |
| `TEST_DB_NAME` | Separate integration-test database; it defaults to `<DB_NAME>_test` when omitted. |
| `TEST_DB_SOCKET_PATH` | Optional test-only Unix socket, independent of `DB_SOCKET_PATH`, with the same path and host requirements. |
| `DB_USER` | Database account name. |
| `DB_PASSWORD` | Database account password; its presence is always required. |
| `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` | Optional local compatibility setting; defaults to `false`. |

### Local MySQL account choices

For a local MySQL installation configured with a loopback-only `root` account and an empty password, use only local values such as:

```dotenv
DB_HOST=127.0.0.1
DB_USER=root
DB_PASSWORD=
```

The application permits this only for `development` or `test` on `localhost`, `127.0.0.1`, or `::1`. It must never be used for a remote or production database.

For a password-protected local account, use the account name and its private password instead:

```dotenv
DB_HOST=127.0.0.1
DB_USER=your_dedicated_db_user
DB_PASSWORD=your_private_local_password
```

Do not copy either example as real credentials. Keep production accounts non-root, password-protected, and least-privileged.

For local development or test only, an explicitly empty `DB_PASSWORD` is accepted when `DB_HOST` is a loopback host (`localhost`, `127.0.0.1`, or `::1`). It is not accepted for remote connections or production. A dedicated password-protected MySQL account is preferred even locally; production must use a dedicated non-root account with a non-empty password.

For a local MySQL Unix socket, set `DB_SOCKET_PATH` to the server's absolute socket path, for example `/var/run/mysqld/mysqld.sock`, and keep `DB_HOST` loopback. Discover the actual path on your installation with `SELECT @@socket` through an authenticated MySQL session. Runtime, migrations, seeders, the connection checker and Admin CLI share this setting. Test connections use only `TEST_DB_SOCKET_PATH`; production ignores both socket variables. The configured database account and password are still required.

If a local MySQL installation reports an RSA public-key retrieval error, `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` is allowed only for a loopback development or test connection. It accepts an untrusted RSA public key and is not appropriate for remote or production databases. Use TLS or an authenticated server-key approach outside local development.

Authentication commands also need the JWT and CORS values in `.env.example`. Generate a private local `JWT_SECRET`; do not use an example placeholder or share the result.

This Node.js command works in Linux/macOS terminals and Windows PowerShell:

```text
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Copy the generated value privately into the `JWT_SECRET` entry in `.env`, then keep `.env` untracked and do not share the value in chat, screenshots, commits, or documentation.

## Create databases

The default development database is `otm_gym_dev`; the default test name is `otm_gym_dev_test`. `TEST_DB_NAME` may use another name, but it must differ from `DB_NAME`. Create the databases with phpMyAdmin or MySQL. All 24 application table defaults and ordinary character columns use `utf8mb4` / `utf8mb4_general_ci`. The approved exceptions are `auth_sessions.token_hash` and `token_family`, which use `ascii` / `ascii_bin`. Existing binary status checks remain unchanged:

```sql
CREATE DATABASE IF NOT EXISTS `otm_gym_dev`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

CREATE DATABASE IF NOT EXISTS `otm_gym_dev_test`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;
```

Create the test database only when running the integration suite. Do not point database tests at `otm_gym_dev`. `CREATE DATABASE IF NOT EXISTS` does not change an existing database default, prove it is empty, or remove existing tables or data; the guarded integration suite will refuse a populated or unexpected test database.

The guarded `npm run db:migrate` command checks the database default before launching the Sequelize CLI, so an incompatible default fails before migration metadata or application tables are created. The first migration repeats the check as a safeguard for direct CLI use; invoking Sequelize CLI directly can create its own metadata table before that safeguard. The guarded command accepts `--env`, `--to` and `--debug`; alternate CLI configuration or connection URL options are rejected to prevent checking a different target. Use the project environment configuration and `npm run db:migrate -- --env test` for the configured test database.

## Apply schema and system roles

For migration management, inspect status, apply pending migrations, and initialize fixed roles:

```bash
npm run db:migrate
npm run db:seed
npm run db:check
npm run db:migrate:status
```

The completed migration set creates 24 application tables. `npm run db:check` authenticates and verifies all 24 table collations and all character columns; missing tables, incompatible defaults or unexpected token collations produce a nonzero result. Do not use `sequelize.sync()` or manually alter a shared schema. Create a new migration for an approved future schema change.

Security hardening introduced no database migrations. A development database with the current Staff schema does not need to be rebuilt solely for this security release.

The seeder adds missing `Admin`, `Receptionist`, `Trainer`, and `Accountant` roles. It does not overwrite existing roles or rely on numeric role IDs. Its rollback is intentionally unsupported because it cannot safely identify only records created by the seeder.

### Optional sample data

Sample data is separate from `npm run db:seed`. Never load it into an important or shared database. Only use a confirmed disposable local MySQL database whose name ends in `_sample` or `_test`; apply migrations and fixed roles first. Create or select an existing user deliberately to record the sample expenses. The loaders require matching `NODE_ENV` and CLI `--env` values (`development` or `test`), a loopback host, the exact target database confirmation, and the selected user ID. For example, after configuring `TEST_DB_NAME=gym_sample` and a local `DB_HOST`:

```bash
NODE_ENV=test SAMPLE_SEED_DATABASE=gym_sample SAMPLE_SEED_USER_ID=7 \
  ./node_modules/.bin/sequelize db:seed:all --env test --seeders-path src/database/sample-seeders
```

Replace `7` with the chosen existing user ID. Equipment loads only into an empty equipment table. Expense categories and expenses must both be empty; if both already contain data, the expense loader skips them. A partly populated pair is rejected. Inserts are transactional, and automatic rollback is unsupported because sample records cannot be distinguished safely from real records.

The CLI stores completed seeder filenames in `SequelizeData`. If an earlier run recorded either sample filename, the optional command can skip it even after the file has moved. Inspect that history and the target data before proceeding; do not edit seeder history manually. The safeguards check the configured loopback target and connected database name, but cannot prove that a local tunnel does not lead to a remote server or that a database is disposable; the operator must verify both.

For an existing database, arrange a verified backup, collision assessment and approved conversion plan before any coordinated recovery. Changing collation changes equality, uniqueness and ordering: for example, trailing spaces and distinct supplementary characters may compare differently. A rebuild removes schema data and history; it is never normal troubleshooting and must not be used for shared, production, or unknown databases.

## Synchronize an existing local database

Sequelize records completed migration filenames in `SequelizeMeta`. It does not rerun a migration merely because its file later changes. The current 24-migration set includes columns and CHECK constraints that were consolidated into original table-creation migrations, so a database that already recorded those migrations is not changed automatically.

Use the path that matches your database:

### Fresh database

Create the database as shown above, then run:

```bash
npm run db:migrate
npm run db:seed
npm run db:check
npm run db:migrate:status
npm run admin:create
```

`admin:create` is interactive and is needed only when you need a local Admin login. An explicitly empty `DB_PASSWORD` for local loopback `root` is supported as described in [Local MySQL account choices](#local-mysql-account-choices).

### Disposable development database

Only if the database contains no needed data, stop the backend, drop and recreate that development database in MySQL, then follow the **Fresh database** steps. **`DROP DATABASE` permanently deletes every table and all data in that database.** Never use it for shared, production, unknown, or important-data databases.

### Database with important data

Do not drop the database, delete `SequelizeMeta`, or edit tables by hand. First make a verified backup, then inspect:

```bash
npm run db:check
npm run db:migrate:status
```

If the status already shows the original migrations as applied, running `npm run db:migrate` will not reapply their consolidated definitions. If columns or CHECK constraints are missing, stop and obtain an approved additive reconciliation migration or a controlled schema comparison. Do not try to repair the migration history manually. `npm run db:seed` may be run after review to add any missing fixed roles; it does not overwrite existing roles.

## Guarded database integration tests

Run this only after configuring a separate, empty loopback test database:

```bash
npm run test:db
```

The suite requires `NODE_ENV=test`, verifies `SELECT DATABASE()` against `TEST_DB_NAME`, rejects production-like names, remote hosts, development-database selection, unexpected tables, and existing data. It applies and rolls back schema only in the configured test database and never drops a database. See [testing strategy](../context/ARCHITECTURE.md#setup-and-verification) for details.

`npm run test:db` starts a Node.js launcher that establishes `NODE_ENV=test` before application configuration loads. Do not set `NODE_ENV=test` manually for normal use. The launcher rejects an explicitly set incompatible environment instead of silently changing it.

See the README for first-time setup and Admin creation. See the [authentication reference](../api/authentication.md) for emergency session-revocation procedures.

## Platform compatibility

The Node.js, Sequelize CLI, and MySQL setup commands, including `npm run test:db`, are intended to work on Linux, macOS, and Windows PowerShell. The database-test command now uses a Node.js launcher to establish `NODE_ENV=test` before configuration loads, so it does not depend on a POSIX shell assignment. This documentation has been verified from Linux only; it does not claim macOS or Windows execution verification.

## Models and associations

Use the shared registry in `src/models/index.js` and its shared Sequelize connection. Model attributes use camelCase; BIGINT identifiers and DECIMAL values arrive as strings. Preserve exact values internally and respect each existing API's wire contract. Explicit MySQL-managed timestamps may require a reload after writes; include that reload in the transaction when its failure must roll back creation. Pass the transaction to every related read and write.

### Association aliases

`belongsTo` stores the foreign key, `hasOne` loads one record, and `hasMany` loads a list. Use aliases exactly.

| Source | Aliases |
| --- | --- |
| `Role` | `users` |
| `User` | `role`, `staff`, `authSessions`, `createdGymClasses`, `gymAttendancesCheckedIn`, `gymAttendancesCheckedOut`, `recordedStaffWorkAttendances`, `recordedExpenses`, `classBookingsCreated`, `classBookingsCancelled`, `submittedReports`, `reviewedReports`, `recordedClassAttendances`, `createdNotifications`, `notificationRecipients` |
| `Staff` | `user`, `trainer`, `workAttendances` |
| `AuthSession` | `user`, `replacedBySession` |
| `Member` | `subscriptions`, `gymMemberAttendances`, `payments`, `classBookings`, `classAttendances`, `notifications` |
| `Guest` | `payments`, `classAttendances` |
| `MembershipPlan`, `Promotion` | `subscriptions` |
| `DailyPass` | `payments` |
| `ExpenseCategory` | `expenses` |
| `Trainer` | `staff`, `gymClasses` |
| `Subscription` | `member`, `membershipPlan`, `promotion`, `payments`, `notifications` |
| `GymClass` | `trainer`, `createdByUser`, `classBookings`, `staffReports`, `classAttendances`, `notifications` |
| `GymMemberAttendance` | `member`, `checkedInByUser`, `checkedOutByUser` |
| `StaffWorkAttendance` | `staff`, `recordedByUser` |
| `Expense` | `expenseCategory`, `recordedByUser` |
| `Payment` | `member`, `guest`, `subscription`, `dailyPass` |
| `ClassBooking` | `gymClass`, `member`, `bookedByUser`, `cancelledByUser`, `classAttendance` |
| `StaffReport` | `submittedByUser`, `reviewedByUser`, `relatedGymClass`, `notifications` |
| `ClassAttendance` | `gymClass`, `member`, `guest`, `classBooking`, `recordedByUser` |
| `Notification` | `createdByUser`, `member`, `subscription`, `staffReport`, `relatedGymClass`, `recipients` |
| `NotificationRecipient` | `notification`, `recipientUser` |
| `Equipment` | No association |

```js
const member = await Member.findByPk(memberId, {
  include: [{ model: Subscription, as: 'subscriptions', include: [{ model: MembershipPlan, as: 'membershipPlan' }] }]
});
```

Keep business rules in services and respect foreign keys. Unimplemented workflows must address class capacity, attendance and booking participant consistency, payment ownership/type, promotion use, notification recipient authorization and StaffReport transitions.
