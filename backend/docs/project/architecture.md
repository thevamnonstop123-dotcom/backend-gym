# Architecture

## Current implementation

OTM Gym uses a traditional MVC structure with a Service Layer for feature workflows. The currently implemented API surface is `GET /api/health`; it uses Express configuration, a route, a controller, and shared error middleware. The database foundation provides environment validation, a reusable Sequelize instance, Sequelize CLI configuration, migrations, and a role seeder.

`src/app.js` creates the Express application. `src/server.js` is the executable listener entry point. Importing `app.js` does not open a MySQL connection, so base HTTP tests remain database-independent.

## Structure and responsibilities

| Area | Current state | Responsibility |
| --- | --- | --- |
| `src/config/` | Implemented | Loads and validates environment settings; provides shared runtime and Sequelize CLI database configuration. |
| `src/controllers/` | Implemented | Translates HTTP requests and responses. |
| `src/routes/` | Implemented | Registers paths, methods, and middleware order. |
| `src/middleware/` | Implemented | Provides reusable HTTP processing, not-found handling, and error responses. |
| `src/database/migrations/` | Implemented | Holds version-controlled schema changes. |
| `src/database/seeders/` | Implemented | Holds controlled initial data, currently system roles. |
| `src/scripts/` | Implemented | Holds executable maintenance commands, including the connection check. |
| `test/` | Implemented | Holds database-independent HTTP and configuration tests. |
| `database-tests/` | Implemented | Holds the separately invoked MySQL integration suite. |
| `src/services/` | Reserved | Will hold workflows, policy, transactions, and persistence coordination. |
| `src/models/` | Reserved | Will hold Sequelize entity mappings and associations. |
| `src/validators/` | Reserved | Will hold reusable endpoint input contracts. |
| `src/utils/` | Reserved | Will hold small, pure, domain-independent helpers. |

The four reserved directories contain only `.gitkeep`. Git does not track empty directories; `.gitkeep` preserves the intended layout and does not mean the layer is implemented.

Create the first real module only when a feature needs it. For example, add a member service when creating a member needs business rules or a transaction; add a Member model after its table is approved; add a member-create validator after the request body is agreed; add a utility only for a genuinely shared pure helper, not domain policy such as attendance eligibility.

## Request flow

For a future feature endpoint, the intended direction is:

```text
route → HTTP middleware → controller → service → model → MySQL
                         │
                         └→ central error middleware
```

Routes own path and middleware composition. Controllers extract validated input and map results to HTTP responses. Services own business workflows, transactions, and persistence coordination; they do not use `req` or `res`. Models map approved tables and associations. Middleware owns reusable HTTP concerns. A service reports errors; central error middleware formats the API response.

Input validation, business validation, authorization, and database constraints have different roles. A validator checks request shape; a service checks state-dependent rules; future authorization checks whether an authenticated actor may act; database constraints protect integrity for every writer. For example, a unique email constraint remains necessary even if a service first checks for an existing email.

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

The current health endpoint and unknown `/api` route handling are implemented. Authentication, RBAC, member management, payments, subscriptions, attendance, and related models are planned, not implemented.

## Database boundary

The runtime application and Sequelize CLI use the same environment-based settings. Creating the Sequelize instance does not authenticate; `npm run db:check` is the explicit command that calls `sequelize.authenticate()` and closes the connection. Schema changes use migrations, never `sequelize.sync()`.

See [database design](database-design.md) for schema and configuration decisions, and [database setup](../guides/database-setup.md) for commands.
