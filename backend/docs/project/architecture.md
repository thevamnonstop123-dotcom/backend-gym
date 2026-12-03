# Architecture

## Current implementation

OTM Gym uses a traditional MVC structure with a Service Layer for feature workflows. The implemented API surface includes `GET /api/health`, the authentication endpoints, `POST /api/users`, Admin-only `GET /api/roles` and `GET /api/users/unlinked`, and Admin-only Staff Management endpoints: `POST /api/staff`, `GET /api/staff`, `GET /api/staff/:staffId`, `PUT /api/staff/:staffId`, `PATCH /api/staff/:staffId/role`, `POST /api/staff/:staffId/account`, `PATCH /api/staff/:staffId/status`, and Staff image `POST`, `GET`, and `DELETE` routes. The authentication routes use Express configuration, routes, controllers, validation, services, models, reusable middleware, and shared error middleware. The database foundation provides environment validation, a reusable Sequelize instance, Sequelize CLI configuration, migrations, and a role seeder.

`src/app.js` creates the Express application. `src/server.js` is the executable listener entry point. Importing `app.js` does not open a MySQL connection, so base HTTP tests remain database-independent.

Staff profile images are processed by a focused service and stored privately in `backend/uploads/staff`, resolved from the service location rather than the process working directory. The database retains only a generated relative WebP filename. Upload parsing runs after the Staff router's authentication and Admin authorization middleware; the application does not mount this directory as public static content.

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

The health endpoint, six authentication/account endpoints, two Admin-only account-selection endpoints, and ten Admin-only Staff Management endpoints are implemented. Authentication verifies current account, staff, role, auth-version, and session state. Authorization supports the four fixed system roles: `Admin`, `Receptionist`, `Trainer`, and `Accountant`. `GET /api/users/unlinked` performs the eligibility filter, joined count, and pagination in MySQL; it returns active unlinked accounts in the API-assignable roles only. Staff listing filters, searches, sorts, and paginates in MySQL and eagerly loads safe optional account data. Search uses escaped substring `LIKE` conditions; this is appropriate for the current scope but can become slow for large datasets, and high `OFFSET` pages also become less efficient. No additional index or search infrastructure is added without measured need. Staff `PUT` is a replacement of editable employment fields: `fullName` is required, while omitted `phone`, `contactEmail`, `position`, `hireDate`, `salaryType`, and `baseSalary` are saved as `null`. Salary rates use validated decimal strings and are distinct from payroll processing. `PATCH /api/staff/:staffId/role` changes only a linked ordinary account's role and uses User → Role → Staff transaction locks. `PATCH /api/staff/:staffId/status` preserves account status; when it deactivates ordinary linked staff, it revokes active sessions and increments `authVersion` in the same transaction. Member management, payments, subscriptions, and attendance remain planned.

## Planned account and staff status behavior

Multiple Admin accounts are supported. They are provisioned exclusively through the trusted interactive local-development CLI; API creation and Staff Management account creation accept only Receptionist, Trainer, and Accountant. The CLI also exclusively manages Admin activation and deactivation. Its lifecycle transaction locks Admin users by `userId`, then the Admin role, related staff records, and target sessions; it refuses to deactivate the final eligible Admin. The implemented Staff role-change endpoint also accepts only those ordinary roles and rejects self-changes and Admin targets. Staff Management deactivation rejects deactivation of staff linked to an Admin account.

The `users.status` account state and `staff.status` employment state are independent. A user may be active without a staff record, including the initial Admin account. Authentication currently denies login, token refresh, and protected API access to an account with a linked inactive staff record.

Staff deactivation preserves the user account and historical records, revokes its existing sessions, and increments the linked user's `authVersion` in the same workflow. Reactivation permits a fresh login only when the linked user account is active; it does not restore previously revoked sessions or reduce `authVersion`. Protected requests evaluate the current role and current account/staff state rather than rely on stale token claims.

Login, token refresh, protected-route enforcement, session revocation, fixed-role authorization, and ordinary staff deactivation/reactivation workflows are implemented.

## Database boundary

The runtime application and Sequelize CLI use the same environment-based settings. Creating the Sequelize instance does not authenticate; `npm run db:check` is the explicit command that calls `sequelize.authenticate()` and closes the connection. Schema changes use migrations, never `sequelize.sync()`.

See [database design](database-design.md) for schema and configuration decisions, and [database setup](../guides/database-setup.md) for commands.
