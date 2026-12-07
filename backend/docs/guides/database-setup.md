# Database setup

Use this guide for local MySQL setup, schema changes, seed data, and the guarded integration suite. Run all commands from `backend/` unless stated otherwise.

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
| `TEST_DB_NAME` | Separate integration-test database; it defaults to `<DB_NAME>_test` when omitted. |
| `DB_USER` | Database account name. |
| `DB_PASSWORD` | Database account password; its presence is always required. |
| `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` | Optional local compatibility setting; defaults to `false`. |

For local development or test only, an explicitly empty `DB_PASSWORD` is accepted when `DB_HOST` is a loopback host (`localhost`, `127.0.0.1`, or `::1`). It is not accepted for remote connections or production. A dedicated password-protected MySQL account is preferred even locally; production must use a dedicated non-root account with a non-empty password.

If a local MySQL installation reports an RSA public-key retrieval error, `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` is allowed only for a loopback development or test connection. It accepts an untrusted RSA public key and is not appropriate for remote or production databases. Use TLS or an authenticated server-key approach outside local development.

Authentication commands also need the JWT and CORS values in `.env.example`. Generate a private local `JWT_SECRET`; do not use an example placeholder or share the result.

This Node.js command works in Linux/macOS terminals and Windows PowerShell:

```text
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Copy the generated value privately into the `JWT_SECRET` entry in `.env`, then keep `.env` untracked and do not share the value in chat, screenshots, commits, or documentation.

## Create databases

The default development database is `otm_gym_dev`; the default test name is `otm_gym_dev_test`. `TEST_DB_NAME` may use another name, but it must differ from `DB_NAME`. Create the databases with phpMyAdmin or MySQL. The project table policy uses `utf8mb4` and `utf8mb4_general_ci`:

```sql
CREATE DATABASE IF NOT EXISTS `otm_gym_dev`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

CREATE DATABASE IF NOT EXISTS `otm_gym_dev_test`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;
```

Create the test database only when running the integration suite. Do not point database tests at `otm_gym_dev`. `CREATE DATABASE IF NOT EXISTS` does not prove an existing database is empty and does not remove existing tables or data; the guarded integration suite will refuse a populated or unexpected test database.

Verify that the configured development connection works:

```bash
npm run db:check
```

This command authenticates, reports the database and application-table character set/collation, verifies the ASCII-binary refresh-token columns, performs a read-only Staff schema compatibility report, closes its connection, and does not create, alter, or remove tables.

## Apply schema and system roles

For a fresh database, inspect status, apply migrations, and initialize the fixed roles:

```bash
npm run db:migrate:status
npm run db:migrate
npm run db:seed
```

The migration history has four foundational table migrations (`roles`, `users`, `staff`, and `auth_sessions`). The Staff migration includes salary, image-reference, and named unique phone/contact-email constraints. Do not use `sequelize.sync()` or manually alter a shared schema.

Security hardening introduced no database migrations. A development database with the current Staff schema does not need to be rebuilt solely for this security release.

The seeder adds missing `Admin`, `Receptionist`, `Trainer`, and `Accountant` roles. It does not overwrite existing roles or rely on numeric role IDs. Its rollback is intentionally unsupported because it cannot safely identify only records created by the seeder.

### Existing local databases

An existing database that recorded an earlier Staff migration may lack schema fields because Sequelize does not re-run an applied migration when its contents change. Run `npm run db:check` first. If it reports a Staff schema mismatch, coordinate a full rebuild only after exporting any local data that must be retained.

A database that previously applied the five-migration Staff baseline has compatible contact constraints but migration history that no longer matches this consolidated four-migration baseline. Back up required local data, then use the approved coordinated rollback and rebuild procedure before using this migration set. `npm run db:check` reports schema compatibility; it does not reconcile migration history.

A rebuild removes local schema data and migration/seed history. It is not a normal setup step and must not be used as a default troubleshooting action. Never reset a shared, production, or unknown database. Resolve duplicate non-null Staff phone numbers and contact emails before restoring local data.

To convert an existing local development database without rebuilding it, follow [the controlled collation conversion procedure](database-collation-conversion.md). It is a manual, data-preserving procedure; neither migrations nor `db:check` alter an existing database.

## Provision and manage Admin accounts

After migration and seeding, create Admin accounts only through the local interactive CLI:

```bash
npm run admin:create
```

Multiple Admin accounts are supported. The API may create or assign only Receptionist, Trainer, and Accountant accounts.

Use these local interactive commands to change an Admin account's activation state:

```bash
npm run admin:deactivate
npm run admin:reactivate
```

Deactivation requires confirmation, preserves at least one eligible Admin, revokes active sessions, and increments `authVersion`. Reactivation does not restore sessions or reduce `authVersion`; the account must sign in again. These commands are not production administration procedures.

## Guarded database integration tests

Run this only after configuring a separate, empty loopback test database:

```bash
npm run test:db
```

The suite requires `NODE_ENV=test`, verifies `SELECT DATABASE()` against `TEST_DB_NAME`, rejects production-like names, remote hosts, development-database selection, unexpected tables, and existing data. It applies and rolls back schema only in the configured test database and never drops a database. See [testing strategy](../project/testing-strategy.md) for details.

`npm run test:db` starts a Node.js launcher that establishes `NODE_ENV=test` before application configuration loads. Do not set `NODE_ENV=test` manually for normal use. The launcher rejects an explicitly set incompatible environment instead of silently changing it.

## Emergency local session revocation

After a suspected local JWT signing-key compromise, stop the backend and other database writers, rotate the private signing key outside Git, then review the dry run:

```bash
npm run auth:revoke-all:dry-run
```

If its target and aggregate counts are correct, run the interactive command and enter the exact confirmation it requests:

```bash
npm run auth:revoke-all
```

The tool is restricted to local `otm_gym_dev` on a loopback host. It revokes all unrevoked sessions and increments all user authentication versions in one transaction. It cannot prove that another database writer is stopped, so it is not a production incident-response process. See the [authentication reference](../project/authentication.md#emergency-signing-key-rotation).

## Deployment reminders

These are operational requirements, not application actions:

1. Deploy one application server on the private gym LAN. Staff devices communicate with the API over HTTPS; do not expose the application or MySQL through Internet port forwarding.
2. When MySQL runs on the application server, bind it to loopback so staff devices cannot connect to it directly. Do not expose port `3306` to the LAN.
3. Use separate least-privileged runtime and migration accounts. Restrict the runtime account to the application schema and, at minimum, grant only `SELECT`, `INSERT`, `UPDATE`, and `DELETE`. Migration accounts need additional schema privileges and must remain separate from runtime credentials.
4. Use production-only configuration, explicit HTTPS CORS origins, and a same-origin deployment where possible.
5. Protect `.env`, database backups, and `backend/uploads/staff`. Back up the database and private image directory together and test restoration.

The application validates its connection configuration but cannot verify MySQL grants, firewall rules, TLS termination, backup quality, or operating-system ownership.

## Platform compatibility

The Node.js, Sequelize CLI, and MySQL setup commands, including `npm run test:db`, are intended to work on Linux, macOS, and Windows PowerShell. The database-test command now uses a Node.js launcher to establish `NODE_ENV=test` before configuration loads, so it does not depend on a POSIX shell assignment. This documentation has been verified from Linux only; it does not claim macOS or Windows execution verification.

`utf8mb4_general_ci` avoids the MySQL-8-only `utf8mb4_0900_ai_ci` collation, but it does not establish support for MariaDB or older MySQL releases. MySQL 8.4 remains the verified database engine until another engine and version pass the guarded integration suite.
