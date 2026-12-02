# OTM Gym backend

The OTM Gym backend is an Express REST API foundation. It currently provides a health endpoint, four completed Sequelize/MySQL migrations, and a system-role seeder. Database connectivity has been verified. Authentication, RBAC, feature models, and business endpoints are not implemented yet.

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

### Project reference

- [Architecture](docs/project/architecture.md) — implemented layers, planned layers, request flow, and module responsibilities.
- [Database design](docs/project/database-design.md) — schema, constraints, configuration decisions, and migration strategy.
- [Testing strategy](docs/project/testing-strategy.md) — base tests, database integration tests, and database isolation.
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
```

`npm test` is database-independent. `npm run test:db` is optional and requires a separately configured, empty test database.
