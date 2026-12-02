# Architecture

## Current implementation

OTM Gym uses a traditional MVC structure with a Service Layer for feature workflows. The implemented API surface includes `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `POST /api/auth/logout-all`, `GET /api/auth/me`, and `POST /api/users`. The authentication routes use Express configuration, routes, controllers, validation, services, models, reusable middleware, and shared error middleware. The database foundation provides environment validation, a reusable Sequelize instance, Sequelize CLI configuration, migrations, and a role seeder.

`src/app.js` creates the Express application. `src/server.js` is the executable listener entry point. Importing `app.js` does not open a MySQL connection, so base HTTP tests remain database-independent.

## Structure and responsibilities

| Area | Current state | Responsibility |
| --- | --- | --- |
| `src/config/` | Implemented | Loads and validates environment settings; provides shared runtime and Sequelize CLI database configuration. |
| `src/controllers/` | Implemented | Translates HTTP requests and responses. |
| `src/routes/` | Implemented | Registers paths, methods, and middleware order. |
| `src/middleware/` | Implemented | Provides reusable HTTP processing, authentication, authorization, not-found handling, and error responses. |
| `src/database/migrations/` | Implemented | Holds version-controlled schema changes. |
| `src/database/seeders/` | Implemented | Holds controlled initial data, currently system roles. |
| `src/scripts/` | Implemented | Holds executable maintenance commands, including the connection check. |
| `test/` | Implemented | Holds database-independent HTTP and configuration tests. |
| `database-tests/` | Implemented | Holds the separately invoked MySQL integration suite. |
| `src/services/` | Implemented | Holds authentication and account-creation workflows, policy, transaction, and persistence coordination. |
| `src/models/` | Implemented | Holds Sequelize entity mappings and associations for the existing database tables. |
| `src/validators/` | Implemented | Holds login and account-creation request contracts and normalization. |
| `src/utils/` | Implemented | Holds reusable email, password, and token helpers. |

Create the first real module only when a feature needs it. For example, add a member service when creating a member needs business rules or a transaction; add a member-create validator after the request body is agreed; add a utility only for a genuinely shared pure helper, not domain policy such as attendance eligibility.

## Request flow

For a future feature endpoint, the intended direction is:

```text
route → HTTP middleware → controller → service → model → MySQL
                         │
                         └→ central error middleware
```

Routes own path and middleware composition. Controllers extract validated input and map results to HTTP responses. Services own business workflows, transactions, and persistence coordination; they do not use `req` or `res`. Models map approved tables and associations. Middleware owns reusable HTTP concerns. A service reports errors; central error middleware formats the API response.

`app.js` owns application-wide middleware such as JSON parsing and error handling. A protected module applies `router.use(authenticate)` once. When every route shares a policy, add router-level authorization, for example `router.use(authorize(...PERMISSIONS.STAFF_MANAGEMENT))`. When operations differ by matrix code, keep authorization next to the route, for example `router.get('/', authorize(...PERMISSIONS.MEMBER_READ), handler)` and `router.post('/', authorize(...PERMISSIONS.MEMBER_CREATE), handler)`. Services enforce record-level restrictions and business rules for Limited matrix access.

Input validation, business validation, authorization, and database constraints have different roles. A validator checks request shape; a service checks state-dependent rules; authentication establishes the current account; authorization checks its current database-backed role; database constraints protect integrity for every writer. For example, a unique email constraint remains necessary even if a service first checks for an existing email.

## HTTP conventions

Future resource paths should be plural and lowercase below `/api`, such as `/api/members`. Use JSON bodies and appropriate HTTP status codes: normally `201` for creation, `200` for successful reads or updates, and `204` when a deletion has no body. Errors use this shape:

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "No API route matches GET /api/members."
  }
}
```

The health endpoint and the six authentication/account endpoints are implemented. Authentication verifies current account, staff, role, auth-version, and session state. Authorization supports the four fixed system roles: `Admin`, `Receptionist`, `Trainer`, and `Accountant`. Only the Admin-only account-creation route currently uses feature authorization. Member management, payments, subscriptions, attendance, Staff Management, and related feature modules are planned.

## Planned account and staff status behavior

The `users.status` account state and `staff.status` employment state are independent. A user may be active without a staff record, including the initial Admin account. Authentication currently denies login, token refresh, and protected API access to an account with a linked inactive staff record.

Planned staff deactivation will preserve the user account and historical records, revoke its existing sessions, and increment the linked user's `authVersion` in the same workflow. Planned reactivation will permit a fresh login only when the linked user account is active; it will not restore previously revoked sessions or reduce `authVersion`. Protected requests will evaluate the current role and current account/staff state rather than rely on stale token claims.

Login, token refresh, protected-route enforcement, session revocation, and fixed-role authorization are implemented. Staff deactivation and reactivation workflows remain planned.

## Database boundary

The runtime application and Sequelize CLI use the same environment-based settings. Creating the Sequelize instance does not authenticate; `npm run db:check` is the explicit command that calls `sequelize.authenticate()` and closes the connection. Schema changes use migrations, never `sequelize.sync()`.

See [database design](database-design.md) for schema and configuration decisions, and [database setup](../guides/database-setup.md) for commands.
