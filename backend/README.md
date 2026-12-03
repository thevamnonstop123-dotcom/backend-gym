# OTM Gym backend

The OTM Gym backend provides health, authentication, Admin account-creation, Admin account-selection, and Admin Staff Management endpoints. Staff Management currently supports creation, listing, details, employment-information updates, ordinary linked-account role changes, account assignment, and employment-status changes. It includes a Sequelize/MySQL database foundation, four fixed system roles (`Admin`, `Receptionist`, `Trainer`, and `Accountant`), authentication middleware, fixed-role authorization middleware, and a system-role seeder. Database connectivity has been verified.

## Quick start

From this directory:

```bash
npm ci
npm run dev
```

Verify the running API:

```bash
curl http://localhost:3000/api/health
```

The health endpoint works without a `.env` file. Database setup is required only for database commands; see the [database setup guide](docs/guides/database-setup.md).

## Documentation

### Guides

- [Getting started](docs/guides/getting-started.md) — install, run, and check the API.
- [Database setup](docs/guides/database-setup.md) — configure local MySQL, migrations, seed data, and optional database tests.
- [Development workflow](docs/guides/development-workflow.md) — everyday validation and adding an approved feature.
- [Middleware guide](docs/guides/middleware-guide.md) — protect routes with authentication and authorization.

### Project reference

- [Architecture](docs/project/architecture.md) — implemented layers, planned layers, request flow, and module responsibilities.
- [Database design](docs/project/database-design.md) — schema, constraints, configuration decisions, and migration strategy.
- [Testing strategy](docs/project/testing-strategy.md) — base tests, database integration tests, and database isolation.
- [Authentication API](docs/project/authentication.md) — implemented authentication and account APIs, plus planned work.
- [Role-Permission Matrix](docs/project/role-permission-matrix.md) — official role access requirements, implemented role checks, and planned module restrictions.
- [Known limitations](docs/project/known-limitations.md) — implementation boundaries, audit findings, and local-only safeguards.

## Available commands

```bash
npm run dev
npm start
npm test
npm run db:check
npm run db:migrate:status
npm run db:migrate
npm run db:seed
npm run test:db
npm run admin:create
npm run admin:deactivate
npm run admin:reactivate
```

`npm test` is database-independent. `npm run test:db` is optional and requires a separately configured, empty test database.

Multiple Admin accounts are provisioned only through `npm run admin:create` in local development. Their activation status is managed only through the interactive `npm run admin:deactivate` and `npm run admin:reactivate` commands. API account creation is limited to Receptionist, Trainer, and Accountant. Staff deactivation and reactivation are implemented for ordinary linked accounts; API mutations of Admin-linked staff remain prohibited. See the [role-permission matrix](docs/project/role-permission-matrix.md) for official feature access requirements and their implementation status.
