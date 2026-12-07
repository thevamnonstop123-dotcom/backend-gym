# Database design

## Platform and configuration

The supported database server is MySQL 8.4. The backend uses Sequelize 6 with `mysql2`. Runtime code and Sequelize CLI read the same environment-based configuration; configuration for development, test, and production is selected lazily, so unused environment credentials are not validated unnecessarily.

Required database settings are `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`. `TEST_DB_NAME` identifies the isolated integration database. Invalid ports, missing values, unsafe test-database selection, and unsafe empty-password use are rejected. An explicitly empty password is accepted only for development or test on a loopback host; production requires a non-empty password.

`DB_ALLOW_PUBLIC_KEY_RETRIEVAL` defaults to `false`. It is accepted only for loopback development or test connections when local MySQL authentication requires it. It permits untrusted RSA public-key retrieval and is not a remote or production control. Local `.env` files are ignored by Git; `.env.example` contains placeholders only. See [database setup](../guides/database-setup.md) for practical configuration.

## Schema and migration history

Four version-controlled migrations define the current schema:

1. `create-roles`
2. `create-users`
3. `create-staff` (including salary, image-reference, phone, and contact-email constraints)
4. `create-auth-sessions`

All application tables use InnoDB with `utf8mb4` and `utf8mb4_general_ci`. The auth-session token hash and token family columns explicitly retain `ascii` with `ascii_bin` for binary-safe token lookup. `utf8mb4_general_ci` broadens collation compatibility, but MySQL 8.4 remains the verified database engine until another engine and version pass the guarded integration suite.

| Table | Purpose | Key constraints and indexes |
| --- | --- | --- |
| `roles` | Fixed system-role names. | Unsigned primary key and unique non-null name; no timestamps. |
| `users` | Login accounts. | Role foreign key, unique email, exact `Active`/`Inactive` status check, indexed role, and millisecond timestamps. |
| `staff` | Employment, contact, compensation-rate, and private image-reference data. | Optional unique user foreign key; unique non-null phone and contact email; exact status check; paired nullable salary fields; nullable image reference; millisecond timestamps. |
| `auth_sessions` | Refresh-token session history. | User and replacement foreign keys, unique binary token hash, token-family lookup index, expiry index, and replacement index. |

`users.role_id` and `staff.user_id` restrict deletion or update of referenced records. The unique index on `staff.user_id` supports its foreign key without a redundant index. `auth_sessions.replaced_by_session_id` is self-referencing and uses `ON DELETE SET NULL`; session token values are stored as hashes, never plaintext refresh tokens.

## Data integrity policies

User email uniqueness follows the table collation and is case- and accent-insensitive. User and Staff statuses use binary `CHECK` expressions, so only exact `Active` and `Inactive` values are valid. Auth-session hashes and token families use ASCII binary comparison.

Staff contact details have separate rules from account login email:

- Non-null `phone` and `contact_email` values are unique, including when the Staff record is inactive.
- Multiple `NULL` values are allowed.
- Staff full names are intentionally not unique.
- `staff_phone_unique` and `staff_contact_email_unique` enforce these rules under concurrent writes.

Compensation data is optional. When recorded, `salary_type` is `monthly`, `daily`, or `hourly`; `base_salary` is `DECIMAL(12,2)`. Named checks reject negative values and require the salary type and amount to be both present or both `NULL`. Monetary values are represented as validated decimal strings in application responses; this is compensation-rate data, not payroll processing.

`staff.image` is a nullable generated filename reference, not binary data. The private filesystem holds the image bytes.

## Authentication and Staff state

The nullable Staff-to-user relationship allows an active account without a Staff record, including an Admin account. `users.status` controls account state; `staff.status` controls employment state. Both are evaluated by authentication when a user has a linked Staff record.

The implemented application creates hashed refresh-token sessions, rotates them on refresh, detects reused rotated tokens, supports logout and logout-all, and reads current roles for protected requests. Staff deactivation revokes all non-revoked sessions and increments the linked ordinary user's authentication version in the same transaction; reactivation requires fresh authentication and does not restore sessions. API operations cannot create, assign, demote, or deactivate Admin accounts.

## Migration and seed policy

Sequelize CLI locates migrations and seeders through `.sequelizerc`. It records migrations in `SequelizeMeta` and persistent seed history in `SequelizeData`. Apply schema changes with `npm run db:migrate`; do not use `sequelize.sync()`.

The role seeder adds the four fixed roles only when they are absent. It intentionally refuses rollback because it cannot identify only records it created while preserving foreign-key safety. MySQL DDL may implicitly commit, so a failed migration must be inspected rather than assumed to have rolled back.

Existing databases that applied the previous five-migration Staff baseline require a coordinated rebuild before using this consolidated four-migration baseline, even though their contact constraints are structurally compatible. Existing databases that predate the consolidated Staff schema may also require a rebuild. Resolve duplicate non-null Staff contact values before restoring local data. These are not normal actions for an up-to-date database; see the [database setup guide](../guides/database-setup.md).

## Operational boundary

The application validates configuration and schema compatibility but cannot verify effective MySQL grants, network firewalls, remote TLS, backups, or operating-system ownership. Production should use separate least-privileged runtime and migration accounts, protected backups, and coordinated backup of the database with the private Staff image directory. See [known limitations](known-limitations.md) and [testing strategy](testing-strategy.md).
