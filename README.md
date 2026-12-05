# OTM Gym Management System

OTM Gym Management System is a staff-facing application for managing a gym's day-to-day operations. It is intended for authorized gym staff on a private local-area network, rather than public member access or Internet-facing use.

This repository currently contains the Express backend, database foundation, authentication and authorization controls, Staff Management, and security hardening. The React frontend and several operational modules remain planned work.

## Implementation status

### Implemented

- Express API health check, database configuration, migrations, seed data, and Sequelize models.
- Authentication with Argon2id password hashing, short-lived access tokens, rotating refresh tokens, replay detection, logout, and session revocation.
- Four fixed system roles: `Admin`, `Receptionist`, `Trainer`, and `Accountant`.
- Admin-only account administration and Staff Management: staff records, contact and salary data, account assignment, ordinary role changes, employment status changes, and protected profile images.
- Security controls for input validation, exact-origin CORS, CSRF checks on cookie-authentication operations, authentication rate limits, HTTP security headers, and safe error responses. Automated secret-scanning verification was performed locally during development.

### Planned

- React frontend implementation and its deployment-specific security policy.
- Subscription, payment, attendance, membership, reporting, and other gym-operation modules.
- Module-specific record-level restrictions required by the Role-Permission Matrix.
- Production deployment operations such as TLS termination and database backup and restore procedures.

## Technology

| Area | Current technology |
| --- | --- |
| Backend | Node.js 24, Express 5, CommonJS |
| Data | MySQL 8.4, Sequelize 6, mysql2 |
| Security | Argon2id, JWT, Helmet, CORS, CSRF validation, express-rate-limit |
| Testing | Node.js built-in test runner and a guarded MySQL integration suite |
| Planned frontend | React |

## Architecture

The backend uses MVC with a Service Layer. Routes compose middleware, controllers handle HTTP input and output, services contain business workflows and transactions, and Sequelize models map the database schema.

```mermaid
flowchart LR
    Client[Client] --> Shared[Global middleware<br/>security headers, CORS, cache policy, JSON parsing]
    Shared --> Route{Route selection}

    Route --> Health[Health route]
    Health --> HealthController[Health controller]

    Route --> Public[Public authentication route]
    Public --> PublicMiddleware[Rate limit and CSRF checks<br/>when configured for the route]
    PublicMiddleware --> PublicValidation[Request validation<br/>when the route accepts input]

    Route --> Protected[Protected business route]
    Protected --> Authenticate[Authenticate]
    Authenticate --> Authorize[Authorize<br/>when the route requires a role]
    Authorize --> ProtectedValidation[Request validation<br/>when required]

    PublicValidation --> Controller[Controller]
    ProtectedValidation --> Controller
    Controller --> Service[Service and transaction workflow]
    Service --> Models[Sequelize models]
    Models --> Database[(MySQL)]
    Controller --> Response[HTTP response]
    HealthController --> Response
```

Deployment components such as a React application, TLS termination, backup infrastructure, and a reverse proxy are not implemented by this repository.

## Quick start — API health check

From the repository root:

```bash
cd backend
npm ci
npm run dev
```

`npm run dev` is a persistent server process. Keep it running, then open a second terminal in the repository and run one of the following health checks:

Linux or macOS:

```bash
curl http://localhost:3000/api/health
```

Windows PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

The health endpoint runs without a `.env` file when `NODE_ENV` is absent, because the application defaults to development and this endpoint does not use database or authentication configuration. Database, authentication, and administrative commands require local environment configuration. Follow the [backend README](backend/README.md) for the practical setup path.

The npm commands are intended to be cross-platform; see the backend guides for the current Bash-only security-tooling exceptions.

## Repository structure

```text
.
├── backend/                 Express API, schema migrations, seeders, tests, and backend docs
│   ├── src/                 Application source organized by responsibility
│   ├── test/                Database-independent application tests
│   └── database-tests/      Guarded MySQL integration tests
├── .gitignore               Rules protecting local credentials and generated artifacts
└── README.md                Project overview and documentation entry point
```

## Documentation

- [Backend README](backend/README.md) — backend onboarding, commands, and local startup.
- [Development workflow](backend/docs/guides/development-workflow.md) — contribution practices and module development.
- [Database setup](backend/docs/guides/database-setup.md) — local MySQL configuration, migrations, seed data, and test isolation.
- [Architecture](backend/docs/project/architecture.md) — layers, request lifecycle, and source organization.
- [Authentication API](backend/docs/project/authentication.md) — login, sessions, authorization, account administration, and browser integration.
- [Staff Management API](backend/docs/project/staff-management.md) — Staff records, compensation, account linking, employment status, and private images.
- [Middleware guide](backend/docs/guides/middleware-guide.md) — route protection and authorization policies.
- [Testing strategy](backend/docs/project/testing-strategy.md) — application, database, and recorded local security verification.
- [Known limitations](backend/docs/project/known-limitations.md) — verified scope boundaries and operational follow-up.

## Project status

The backend is ready for continued feature development and manual acceptance testing in its intended local-development and isolated-test environments. It is not a claim of production readiness: the documented deployment, dependency, frontend, storage, backup, and operational limitations still require resolution before a production rollout.
