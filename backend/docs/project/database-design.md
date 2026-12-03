# Database design

## Platform and configuration

The supported database server is MySQL 8.4. Sequelize 6 uses `mysql2`; both the runtime application and Sequelize CLI read the same validated environment settings. Configuration selects development, test, or production settings lazily, so using one environment does not validate unused environment credentials.

Required database settings are `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`. `TEST_DB_NAME` is required for database integration tests. The configuration rejects missing values, invalid ports, unsafe test-database selection, and unintended empty passwords. An explicitly empty password is accepted only for development or test on a loopback host; production requires a non-empty password.

`DB_ALLOW_PUBLIC_KEY_RETRIEVAL` defaults to `false`. The value `true` is accepted only for development or test on a loopback host, because it allows mysql2 to accept an untrusted RSA public key for local MySQL authentication. It is rejected for remote and production databases. Use TLS or a pinned server key for non-local connections.

Local `.env` files are loaded with `dotenv`, are excluded from Git, and must contain real local credentials only. `.env.example` contains placeholders. The practical setup steps are in the [database setup guide](../guides/database-setup.md).

## Schema

The four foundational table migrations plus one additive Staff-contact migration in `src/database/migrations/` define the schema in dependency order. The Staff migration includes its compensation and image-reference columns. They use InnoDB. The users, staff, and auth_sessions tables use `utf8mb4` with `utf8mb4_0900_ai_ci` as their table default; this collation requires MySQL 8 and is not MariaDB-compatible.

| Table | Purpose | Key constraints and indexes |
| --- | --- | --- |
| `roles` | System role names. | Unsigned integer primary key; unique non-null `name`; no timestamps. |
| `users` | Account data. | FK to `roles`; unique email; exact `Active`/`Inactive` status check; indexed `role_id`; millisecond timestamps. |
| `staff` | Staff profile and compensation-rate data. | Nullable, unique FK to `users`; unique non-null phone and contact email; exact status check; nullable paired salary type/rate; nullable image reference; multiple `NULL` contact values and `user_id` values allowed; millisecond timestamps. |
| `auth_sessions` | Refresh-token session records. | FK to `users`; self-referencing replacement FK; unique ASCII binary token hash; composite session lookup index; expiry and replacement indexes. |

`users.role_id` and `staff.user_id` restrict deletes and updates of referenced records. `auth_sessions.user_id` restricts deletes and updates; `replaced_by_session_id` sets to `NULL` when the referenced session is deleted and restricts updates. The unique index on `staff.user_id` also supports its foreign key, so no redundant index is added.

`staff_phone_unique` and `staff_contact_email_unique` reserve non-null contact values even when a staff record is inactive. Staff names are intentionally not unique. The contact-email index uses the table collation, so normalized case variants conflict. Before applying the additive contact-uniqueness migration to an existing database, resolve any duplicate non-null phone numbers or contact emails manually; the migration does not alter or remove existing records.

`users.email` uses the table collation, so uniqueness is case-insensitive and accent-insensitive. For example, `member@example.com`, `Member@example.com`, and `mémber@example.com` compare as the same value. Status checks use `CAST(status AS BINARY)`, so only exact `Active` and `Inactive` values are accepted. `auth_sessions.token_hash` and `token_family` use ASCII binary comparison for exact token values.

`created_at` and `updated_at` in users and staff use `DATETIME(3)`. MySQL initializes both, and automatically updates `updated_at` on row update. `auth_sessions.created_at` uses `DATETIME(3)` with a current-time default; it has no `updated_at` column.

## Staff compensation and image references

`staff.salary_type` is nullable and accepts only `monthly`, `daily`, or `hourly`. `staff.base_salary` is a nullable `DECIMAL(12,2)` compensation rate, not a JavaScript floating-point value. Named MySQL checks require the salary type and base salary to be supplied together (`staff_salary_pair_check`) and reject negative rates (`staff_base_salary_non_negative_check`). Both values may be `NULL` when compensation has not been recorded.

`staff.image` is a nullable `VARCHAR(255)` reference to a profile-image file. It does not store binary image data. Salary configuration records compensation rates only; payroll processing remains outside the current scope.

The compensation fields are part of the original Staff migration. Rolling back that migration drops the `staff` table and all Staff data, including salary and image references. A development database that recorded the former standalone compensation migration must be rebuilt in a coordinated reset before using this consolidated migration history.

## Account and staff state policy

`users.status` and `staff.status` are separate states. The nullable `staff.user_id` permits active user accounts without staff records, including the initial Admin account. Authentication allows a user without a staff record to proceed when the user is active, but rejects login, refresh, and protected requests when a linked staff record is inactive.

Staff deactivation keeps the user account and historical data, sets the staff employment state inactive, revokes existing auth sessions, and increments the linked user's `auth_version`. Reactivation does not restore revoked sessions or reset `auth_version`; a new login is required and depends on the user account still being active. Protected-route authorization reads the current role so role changes take effect immediately.

API mutations of Admin-linked staff remain prohibited. Module-specific record-level authorization remains planned.

## Migration and seed strategy

Sequelize CLI finds migrations and seeders through `.sequelizerc`. It records applied migrations in `SequelizeMeta` and persistent seed history in `SequelizeData`. Run migrations through `npm run db:migrate`; do not use `sequelize.sync()`.

The system-role seeder adds `Admin`, `Receptionist`, `Trainer`, and `Accountant` only when they are missing. It does not overwrite roles or rely on numeric role IDs. Its rollback intentionally refuses to run because it cannot reliably identify records that were created by that seeder while preserving foreign-key safety.

MySQL DDL can auto-commit. If a migration fails, inspect the actual schema state before attempting a correction or rollback.

## Current scope and limitations

The database schema foundation and Sequelize models are present. Login creates an auth_sessions record containing a refresh-token hash, but RBAC authorization, refresh rotation, user lifecycle workflows, and feature CRUD endpoints are not implemented. The auth_sessions design stores token hashes rather than plaintext refresh tokens; session ownership validation, rotation, revocation, concurrency control, and retention policy remain future service work.

For database test isolation and coverage, see the [testing strategy](testing-strategy.md). For implementation boundaries, dependency-audit findings, and local-only limitations, see [known limitations](known-limitations.md).
