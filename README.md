# OTM Gym Subscription Management System

OTM Gym is a final-year project for managing gym subscriptions and related operations. This repository currently contains the backend foundation.

## Current status

Implemented: an Express health endpoint, validated Sequelize/MySQL configuration, four database migrations (`roles`, `users`, `staff`, and `auth_sessions`), and a system-roles seeder. Authentication, RBAC application logic, Sequelize models, and feature workflows are not implemented yet.

## Technology

- Node.js 24 and Express 5
- MySQL 8.4
- Sequelize 6 with mysql2
- CommonJS and Node's built-in test runner

## Repository structure

```text
.
├── backend/                 Express API, database foundation, tests, and documentation
└── README.md                Project overview
```

## Documentation

- [Backend README](backend/README.md) — installation, startup, commands, and documentation entry point.
- [Backend developer guides](backend/docs/guides/getting-started.md) — setup, database configuration, and development workflow.
- [Backend project documentation](backend/docs/project/architecture.md) — architecture, database design, testing strategy, and known limitations.

Frontend source code and frontend documentation are not included in the current repository.
