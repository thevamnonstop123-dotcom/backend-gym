# Testing strategy

## Objectives

Tests protect the API contract, input validation, authorization, security controls, database constraints, and important transactional behavior. The project separates fast database-independent tests from guarded real-MySQL tests so normal development does not require a database connection.

## Application test suite

From the repository root, run:

```bash
npm test
```

Node.js 24 discovers `*.test.js` files recursively under `test/`. The current structure groups feature tests under directories such as `test/auth/`, `test/staff/`, `test/rbac/`, `test/security/`, and `test/users/`; configuration, health, and centralized-error tests remain at the test root.

These tests do not connect to MySQL. They use injected or mocked dependencies where appropriate and cover routes, middleware, validators, service behavior, safe serialization, and security controls. Importing `src/app.js` does not authenticate with MySQL.

## Guarded MySQL integration suite

From the repository root, run only after configuring a separate, empty loopback test database:

```bash
npm run test:db
```

The suite is intentionally separate from `npm test`. It verifies migrations, role seeding, MySQL constraints, selected Staff Management transactions, Admin lifecycle serialization, and real database behavior.

`npm run test:db` invokes a Node.js launcher that sets `NODE_ENV=test` before loading the integration entry point, configuration, models, or database modules. The integration entry invokes Sequelize CLI through the Node executable rather than a platform-specific `.bin` shim. These choices avoid POSIX shell assignment and executable-shim dependencies and are intended for Linux, macOS, and Windows PowerShell. They have been executed only on Linux; native macOS and Windows behavior remains unverified.

Before any write, it requires `NODE_ENV=test`, an explicit `TEST_DB_NAME`, a loopback host, and a test name distinct from `DB_NAME`. It verifies `SELECT DATABASE()` against the configured test database; refuses production-like names, unexpected tables, existing data, remote hosts, and the development database; and never drops a database.

The suite applies migrations and seed data only to its disposable target, exercises migrations and constraints, rolls migrations back in reverse dependency order, and reapplies them. On successful completion it removes the schema objects and metadata it created, leaving the test database empty. These safeguards reduce risk but do not verify production credentials, remote transport security, or production data behavior.

## Local security verification record

Automated secret scanning was performed locally during development. Its recorded results are historical verification evidence, not distributed tooling or an instruction for other developers to install a hook or run an unavailable script. Continue to inspect diffs for credentials, tokens, generated files, and other sensitive local data before staging.

## Selecting checks

| Change type | Minimum expected verification |
| --- | --- |
| Documentation only | Link/command review and `git diff --check`. |
| Validator, controller, route, middleware, or service | Relevant application tests and `npm test`. |
| Migration, model, constraint, transaction, or MySQL query | `npm test`, `npm run test:db`, and `git diff --check`. |
| Authentication, authorization, CORS, CSRF, headers, rate limit, or upload | Relevant focused tests, `npm test`, and `git diff --check`. |
| Dependency change | Relevant tests, `npm audit`, lockfile review, and compatibility assessment. |

Add focused regression tests when a defect is corrected. Use real MySQL tests for behavior that mocks cannot prove, such as database constraints, migration ordering, or multi-connection contention. Do not claim mocked tests establish real transaction behavior.

## Recorded verification snapshots

These are dated local verification records, not permanent targets and not CI execution evidence.

### 2026-12-05 — independent SEC-012.3 verification

- `npm test`: 176 passing application tests across 30 test files.
- `npm run test:db`: 36 passing isolated MySQL integration tests.
- Local automated secret-scanning verification: 10 passing checks.

### 2026-12-05 — SEC-012.4 portability verification

- `npm test`: 176 passing application tests.
- `npm run test:db`: 36 passing isolated MySQL integration tests.

The portability verification reran the application and guarded MySQL suites after replacing the POSIX-only test command. It did not rerun local automated secret scanning, so the 10-check result belongs only to the independent SEC-012.3 snapshot.

## Review expectations

Before opening a pull request, inspect the diff, verify the intended scope, and check for secrets, generated files, stale paths, and documentation drift. Run the checks appropriate to the change, document any skipped integration test and its reason, and never stage or commit `.env`, uploads, databases, or temporary artifacts.
