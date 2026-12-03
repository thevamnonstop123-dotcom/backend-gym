# Database setup

## 1. Install dependencies

```bash
cd backend
npm ci
```

## 2. Create local databases

Create a local development database named `otm_gym_dev` with phpMyAdmin or MySQL. Create a separate, empty `otm_gym_test` database only if you plan to run the optional database integration tests.

## 3. Create private environment settings

```bash
cp .env.example .env
```

`.env` is private and ignored by Git. Do not commit or share it. The application, Sequelize CLI, and database check load this file through the same configuration module.

### Local MySQL without a password

Use this only for a local loopback development account:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=otm_gym_dev
TEST_DB_NAME=otm_gym_test
DB_USER=root
DB_PASSWORD=
DB_ALLOW_PUBLIC_KEY_RETRIEVAL=false
```

### Local MySQL with a password

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=otm_gym_dev
TEST_DB_NAME=otm_gym_test
DB_USER=your_dedicated_db_user
DB_PASSWORD=replace_with_a_local_secret
DB_ALLOW_PUBLIC_KEY_RETRIEVAL=false
```

Use a dedicated password-protected MySQL account where possible. Passwordless accounts are accepted only for local development or test connections, never for remote or production connections.

If MySQL reports an RSA public-key retrieval error, set `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` only for local development or test. Never enable it for a remote or production database. See [database design](../project/database-design.md) for the security limitation.

## 4. Verify the connection

```bash
npm run db:check
```

Expected output:

```text
Database connection verified.
Staff schema: staff table not present; apply migrations for a fresh installation.
```

The second line is the read-only Staff schema report. On a migrated database it reports either that all required objects are present or which compensation columns and contact-uniqueness indexes are missing. This command authenticates and closes its connection; it does not create or modify tables.

## 5. Apply approved schema changes

Inspect migration status, then apply approved migrations and initialize missing system roles:

```bash
npm run db:migrate:status
npm run db:migrate
npm run db:seed
```

Do not use `sequelize.sync()` or manually change shared schema. The role seeder adds only missing predefined roles and does not overwrite existing roles.

The compensation and image-reference columns belong to the consolidated `create-staff` migration, and the contact-uniqueness indexes belong to the later additive migration. Do not reintroduce the abandoned standalone Staff-compensation migration and do not add another migration for these columns.

`npm run db:check` is read-only. In addition to authenticating, it checks `INFORMATION_SCHEMA` for the Staff compensation columns and contact-uniqueness indexes and reports whether the schema is compatible. It never creates, alters, or drops schema objects.

### Fresh installations

A database with no applied migrations is a fresh installation. `db:migrate:status` shows no applied migrations; `db:migrate` applies the consolidated migration history, and `db:seed` adds the four system roles. `npm run db:check` reports that the Staff objects are present. No rebuild is needed.

### Existing installations

An existing development database that already recorded the original `create-staff` migration has a mismatch. Sequelize tracking is keyed by migration filename, so `db:migrate` skips the edited migration: `salary_type`, `base_salary`, and `image` are never added, while the additive contact-uniqueness migration adds only the two indexes. The application will fail on Staff reads and writes against such a database.

Development data is disposable for this project. Coordinate a full rebuild with the team:

1. Export any local data you need to keep. Rebuilding removes schema data.
2. Confirm the mismatch with `npm run db:check`; it reports the missing Staff columns/indexes without modifying anything.
3. Remove all migrated schema objects and their migration/seed history (`SequelizeMeta` and `SequelizeData`) from the development database through the coordinated project reset process. Do not hand-edit only the Staff table.
4. Run `npm run db:migrate` and `npm run db:seed` again. Seeding restores the four system roles.
5. Recreate Admin accounts with `npm run admin:create`; account data does not survive the rebuild.
6. Run `npm run db:check` again and confirm the Staff schema report shows all required objects.

Skip steps 3–5 for a fresh installation. Existing contact data that violates the new uniqueness rules must be resolved before the additive migration is applied.

## 6. Manage Admin accounts locally

After migrations and system-role seeding, use an interactive local-development terminal:

```bash
npm run admin:create
```

The command securely prompts for an Admin email and an 8 to 128 character password. Multiple Admin accounts are supported. It refuses non-local environments, missing Admin roles, and duplicate email addresses.

To change an Admin account's status, use an interactive local-development terminal:

```bash
npm run admin:deactivate
npm run admin:reactivate
```

Both commands ask for the Admin email and an explicit confirmation. Deactivation refuses to remove the final eligible Admin, revokes that Admin's active sessions, and increments `authVersion`. Reactivation preserves `authVersion` and does not restore revoked sessions, so a fresh login is required.

## Optional: run database integration tests

Only run this after configuring the separate, empty `TEST_DB_NAME` database:

```bash
npm run test:db
```

The command refuses development, production-named, remote, non-empty, or unexpected databases. It applies and rolls back migrations only in the configured test database, and leaves that database empty when it finishes. See the [testing strategy](../project/testing-strategy.md) for its safeguards.

## Local Staff image storage

Staff profile images are private local files under `backend/uploads/staff` and are ignored by Git. Back up this directory together with the database: the database stores only image references, not image bytes.
