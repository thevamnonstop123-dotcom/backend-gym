# Testing strategy

## Base test suite

Run the database-independent suite with:

```bash
cd backend
npm test
```

It uses Node’s built-in test runner and covers HTTP behavior and configuration without requiring a live MySQL connection. Importing the Express app does not authenticate with MySQL.

## Optional database integration suite

Run the database suite only after configuring a separate, empty local `TEST_DB_NAME` database:

```bash
npm run test:db
```

This suite is separate from `npm test`. It checks migrations, the system-role seeder, and database constraints for roles, users, staff, and auth sessions.

The DB-008 verification recorded 20 passing base tests and 11 passing database integration tests. Database connectivity was also verified with `npm run db:check` using valid local credentials.

Before any write or destructive operation, the suite requires `NODE_ENV=test`, an explicit `TEST_DB_NAME`, a loopback host, and a database name that differs from `DB_NAME`. It verifies `SELECT DATABASE()` matches the configured test database, rejects production-named databases, and refuses to start if unexpected tables or data are present. It never drops a database.

The suite applies migrations and seed data only to the configured test database, tests constraints, rolls migrations back in reverse dependency order, and reapplies them to verify repeatability. It manages the intentionally non-reversible role seeder only inside that disposable test database. On successful completion, it removes the tables and migration/seed history it created, leaving the test database empty.

## Review checks

Use the narrowest relevant checks for a change:

```bash
git diff --check
npm test
```

For database changes, also run `npm run test:db` after preparing the isolated test database. See [database setup](../guides/database-setup.md) for configuration and [database design](database-design.md) for the schema policy.
