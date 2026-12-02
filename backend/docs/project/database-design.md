# Database design

## Platform and configuration

The supported database server is MySQL 8.4. Sequelize 6 uses `mysql2`; both the runtime application and Sequelize CLI read the same validated environment settings. Configuration selects development, test, or production settings lazily, so using one environment does not validate unused environment credentials.

Required database settings are `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`. `TEST_DB_NAME` is required for database integration tests. The configuration rejects missing values, invalid ports, unsafe test-database selection, and unintended empty passwords. An explicitly empty password is accepted only for development or test on a loopback host; production requires a non-empty password.

`DB_ALLOW_PUBLIC_KEY_RETRIEVAL` defaults to `false`. The value `true` is accepted only for development or test on a loopback host, because it allows mysql2 to accept an untrusted RSA public key for local MySQL authentication. It is rejected for remote and production databases. Use TLS or a pinned server key for non-local connections.

Local `.env` files are loaded with `dotenv`, are excluded from Git, and must contain real local credentials only. `.env.example` contains placeholders. The practical setup steps are in the [database setup guide](../guides/database-setup.md).

## Schema

Migrations in `src/database/migrations/` define four tables in dependency order. They use InnoDB. The users, staff, and auth_sessions tables use `utf8mb4` with `utf8mb4_0900_ai_ci` as their table default; this collation requires MySQL 8 and is not MariaDB-compatible.

| Table | Purpose | Key constraints and indexes |
| --- | --- | --- |
| `roles` | System role names. | Unsigned integer primary key; unique non-null `name`; no timestamps. |
| `users` | Account data. | FK to `roles`; unique email; exact `Active`/`Inactive` status check; indexed `role_id`; millisecond timestamps. |
| `staff` | Staff profile data. | Nullable, unique FK to `users`; exact status check; multiple `NULL` `user_id` values allowed; millisecond timestamps. |
| `auth_sessions` | Refresh-token session records. | FK to `users`; self-referencing replacement FK; unique ASCII binary token hash; composite session lookup index; expiry and replacement indexes. |

`users.role_id` and `staff.user_id` restrict deletes and updates of referenced records. `auth_sessions.user_id` restricts deletes and updates; `replaced_by_session_id` sets to `NULL` when the referenced session is deleted and restricts updates. The unique index on `staff.user_id` also supports its foreign key, so no redundant index is added.

`users.email` uses the table collation, so uniqueness is case-insensitive and accent-insensitive. For example, `member@example.com`, `Member@example.com`, and `mémber@example.com` compare as the same value. Status checks use `CAST(status AS BINARY)`, so only exact `Active` and `Inactive` values are accepted. `auth_sessions.token_hash` and `token_family` use ASCII binary comparison for exact token values.

`created_at` and `updated_at` in users and staff use `DATETIME(3)`. MySQL initializes both, and automatically updates `updated_at` on row update. `auth_sessions.created_at` uses `DATETIME(3)` with a current-time default; it has no `updated_at` column.

## Planned account and staff state policy

`users.status` and `staff.status` are separate states. The nullable `staff.user_id` permits active user accounts without staff records, including the initial Admin account. Future authentication will allow a user without a staff record to proceed when the user is active, but will reject login, refresh, and protected requests when a linked staff record is inactive.

Future staff deactivation will keep the user account and historical data, set the staff employment state inactive, revoke existing auth sessions, and increment the linked user's `auth_version`. Reactivation will not restore revoked sessions or reset `auth_version`; a new login will be required and will depend on the user account still being active. Future protected-route authorization will read the current role so role changes take effect immediately.

This policy is not application behavior yet; it documents the intended implementation for later authentication and staff-management work.

## Migration and seed strategy

Sequelize CLI finds migrations and seeders through `.sequelizerc`. It records applied migrations in `SequelizeMeta` and persistent seed history in `SequelizeData`. Run migrations through `npm run db:migrate`; do not use `sequelize.sync()`.

The system-role seeder adds `Admin`, `Receptionist`, `Trainer`, and `Accountant` only when they are missing. It does not overwrite roles or rely on numeric role IDs. Its rollback intentionally refuses to run because it cannot reliably identify records that were created by that seeder while preserving foreign-key safety.

MySQL DDL can auto-commit. If a migration fails, inspect the actual schema state before attempting a correction or rollback.

## Current scope and limitations

The database schema foundation and Sequelize models are present. Login creates an auth_sessions record containing a refresh-token hash, but RBAC authorization, refresh rotation, user lifecycle workflows, and feature CRUD endpoints are not implemented. The auth_sessions design stores token hashes rather than plaintext refresh tokens; session ownership validation, rotation, revocation, concurrency control, and retention policy remain future service work.

For database test isolation and coverage, see the [testing strategy](testing-strategy.md). For implementation boundaries, dependency-audit findings, and local-only limitations, see [known limitations](known-limitations.md).
