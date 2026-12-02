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
```

This command authenticates and closes its connection; it does not create or modify tables.

## 5. Apply approved schema changes

Inspect migration status, then apply approved migrations and initialize missing system roles:

```bash
npm run db:migrate:status
npm run db:migrate
npm run db:seed
```

Do not use `sequelize.sync()` or manually change shared schema. The role seeder adds only missing predefined roles and does not overwrite existing roles.

## 6. Create the initial Admin account

After migrations and system-role seeding, use an interactive local-development terminal:

```bash
npm run admin:create
```

The command securely prompts for the Admin email and an 8 to 128 character password. It refuses non-local environments, missing Admin roles, duplicate email addresses, and any existing Admin account.

## Optional: run database integration tests

Only run this after configuring the separate, empty `TEST_DB_NAME` database:

```bash
npm run test:db
```

The command refuses development, production-named, remote, non-empty, or unexpected databases. It applies and rolls back migrations only in the configured test database, and leaves that database empty when it finishes. See the [testing strategy](../project/testing-strategy.md) for its safeguards.
