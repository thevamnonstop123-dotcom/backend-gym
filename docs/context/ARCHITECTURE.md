# System architecture

Implementation snapshot: backend integration commit `c39b96c2c18fd1d7dfe85514d33a53903f894878`, 15 December 2026. The assignment's technical and database requirements are on pp. 25–30. Current implementation details are drawn from the team's integration evidence, not a fresh full-repository inspection. Verify relevant files before editing.

## Documentation checkpoint update (23 December 2026)

This section records subsequent working-tree facts and supersedes stale 15 December statements where they conflict; earlier audit/history below is preserved.

- The working tree includes later commits and uncommitted tests/doc changes on `main`. `src/app.js` mounts, in order: auth, health, roles, staff, trainers, users, plans aliases, membership settings, members (lifecycle router then member router), daily-pass plans, promotions, payments, subscriptions, daily-pass transactions, receipts, gym attendance, staff attendance, class schedules, class bookings, class attendance, History & Analytics, equipment, expense categories, expenses and reports. There is no mounted notification or dashboard route.
- Successful response shapes are not fully uniform. Examples: Staff/Auth and trainer routes use `{ data: ... }`; class booking/attendance and promotions use `{ success: true, data: ... }`; gym attendance uses `{ success: true, ... }`; membership lifecycle and payment routes often return `{ message, ...result }` with named fields such as `payment`, `payment`/`subscription`/`member`; daily-pass plan routes use `{ data: ... }`. Expected errors in several older controllers use `{ message, error }`, while safe application errors may expose `error: { code, message }`; the centralized `validate`/error handler returns `{ error: { code, message } }` for safe errors and the generic 500 envelope for unexpected failures. Verify the route-specific API reference before writing clients; do not assume one envelope for all routes.
- Authorization is database-backed `authenticate` followed by role `authorize` checks and service-level scope/record checks. Notable current differences: member list/detail exclude Trainer by route filter; class-schedule read excludes Trainer by route filter; daily-pass plan read allows Admin/Receptionist/Accountant; gym/staff attendance are Admin/Receptionist and Admin respectively (staff attendance Admin-only in backend); class-attendance read allows Trainer but enforces own-class scope; bookings/trainer detail enforce own scope for Trainer; write/create/cancel roles are narrower than read. `PERMISSIONS` constants alone are not proof a route uses them or that Limited checks are enforced.
- Validation boundaries differ: newer membership-plan, daily-pass-plan, promotion, staff, trainer and lifecycle services/validators enforce explicit field/type/length rules; several older routes (members, subscriptions, payments, class schedules/bookings/attendance) rely on service checks or minimal middleware. `sanitizeErrorResponses` is mounted before some route groups, not all.
- Registration and lifecycle integrity rules documented in the [Baka handover](../integration/BAKA_HANDOVER.md) and API references apply: server-side registration-fee and plan pricing, explicit registration `paid_amount` validation, three member statuses only, authoritative direct plan-change pricing plus full payment when a balance is due, pending-registration storage for partial/zero payment until settlement, and renewal history written on active renewal/final settlement.
- Canonical migrations remain 24 fresh-schema create-table files. Historical isolated rebuild evidence reports all 24 applied and checked on MySQL 8.4.13; the documentation check did not access MySQL or re-run migrations. A fresh 23 December live database acceptance run is still outstanding.
- Frontend internals are maintained in the separate frontend repository; its documentation records API adapter status, permission-config differences and demo/localStorage limits.

## System boundaries

The project is a staff-operated React application communicating with an Express REST API backed by MySQL. Each developer owns a full-stack module; the frontend and backend remain separate. Keep the shared backend a single application with module boundaries rather than introducing microservices or additional infrastructure.

```text
React UI → HTTP / JSON → Express middleware → routes
       → authorization / validation → controllers → services
       → Sequelize models / transactions → MySQL
```

This is a conceptual flow; inspect actual middleware order for each route. Controllers translate HTTP input/output, services enforce domain behavior, models map persistent data, and migrations define schema. The browser is not a trusted authorization boundary.

## Backend organization

| Location | Responsibility |
|---|---|
| `src/app.js` | Application creation, shared middleware and route registration |
| `src/server.js` | Server entry point |
| `src/config/` | Environment and database configuration |
| `src/routes/` | Route registration and per-route middleware |
| `src/middleware/` | Security, authentication, authorization and error handling |
| `src/validators/` | Request validation |
| `src/controllers/` | HTTP adapters |
| `src/services/` | Business logic, queries and transactions |
| `src/models/index.js` | Central model registry and associations |
| `src/database/migrations/` | Canonical 24-table fresh-schema baseline |
| `src/database/seeders/` | Mandatory initialization (system roles) |
| `src/database/sample-seeders/` | Optional isolated sample data |
| `src/scripts/` | Existing administrative and operational commands |
| `test/`, `database-tests/` | Application and real MySQL verification |

Current backend stack: Node.js 24+, Express 5, Sequelize 6, Sequelize CLI 6, MySQL, mysql2, Argon2 password hashing, JWT authentication. Use the actual package manifest and lockfile for versions; no dependency upgrades are authorized by this document. The separate frontend repository uses React/Vite; consult its own documentation for its current integration state.

## Data architecture

The assignment requires primary/foreign keys, appropriate cardinalities, DECIMAL for money, DATE/DATETIME for dates, and NOT NULL, UNIQUE, DEFAULT and CHECK/ENUM constraints where appropriate. The canonical baseline contains one ordered create-table migration for each of the 24 final application tables. Its first migration rejects databases with existing application tables; it is for fresh installations only. The following logical relationships reflect the reviewed schema:

- Roles → users; users ↔ staff (optional one-to-one); users → auth sessions; staff ↔ trainers.
- Members → subscriptions; membership plans → subscriptions; promotions → subscriptions.
- Subscriptions → payments; payment records may also reference members, guests or daily passes in the current schema. Reconcile these extensions with the approved business requirements rather than inferring policy.
- Members → gym member attendance; users record check-in/out. Staff work attendance is separate.
- Trainers → gym classes; classes and members → class bookings; class attendance may reference bookings, members or guests.
- Expense categories → expenses; users record expenses. Equipment tracks inventory and maintenance.
- Notifications and notification recipients link relevant events and users; staff reports link staff-related workflows and classes.

Keep associations centralized; avoid duplicate models. Use the actual migrations and ERD for physical keys, nullability, cardinality and constraints. Do not edit migrations already applied to important databases without a coordinated migration plan. A runnable SQL export, ERD and table/constraint descriptions are separate assignment deliverables; this summary does not replace them.

### Data and migrations

The shared Sequelize registry is `src/models/index.js`; use its aliases and connection instead of creating duplicate models. MySQL 8.4 uses InnoDB and `utf8mb4_general_ci`, with binary-safe ASCII collation for session tokens. Model BIGINT and DECIMAL values arrive as strings; preserve exact values internally. Some existing HTTP APIs expose numeric IDs and amounts, so do not silently change their wire types. See [model and association guidance](../guides/database-setup.md#models-and-associations).

The schema enforces a unique Staff link for each trainer, exactly one member or guest per class-attendance record, uniqueness for class/date/participant and booking attendance, and uniqueness of each notification/user recipient pair. Nullable unique external subscription identifiers may be absent on multiple rows. These are database constraints; related workflows still need service-level validation and concurrency checks. The physical equipment and expense-category columns are `condition_status` and `category_id`. Verify current migrations and guarded MySQL tests before relying on schema details.

User email uniqueness follows the table collation. Staff phone and contact email are independently unique when non-null, including for inactive staff; multiple nulls and duplicate names are allowed. Staff compensation uses a paired nullable salary type and non-negative DECIMAL amount. Staff image values are private generated file references. Foreign keys restrict dependent deletion where specified in migrations.

Sequelize CLI records migrations in `SequelizeMeta` and seeder history in `SequelizeData`; use versioned migrations, never `sequelize.sync()`. MySQL DDL may implicitly commit, so inspect a failed migration rather than assuming rollback. The system-role seeder refuses automatic rollback because ownership cannot be established safely. See [database setup](../guides/database-setup.md).

## Security and HTTP behavior

Assignment minimum (pp. 25–27): login/logout, hashed passwords, private route protection, server-side role checks, required-field and format validation, valid monetary/date ranges, SQL injection prevention, externalized secrets, and sanitized error handling. Never commit `.env`, expose database credentials to the frontend or return stack traces, SQL or passwords to clients. Use parameterized queries or safe ORM APIs.

| Status | Meaning |
|---|---|
| 200 | Successful read/update |
| 201 | Created |
| 204 | Successful deletion with no body, where existing contract uses it |
| 400 | Invalid input / business rule failure |
| 401 | Missing/invalid authentication or wrong credentials |
| 403 | Authenticated but forbidden |
| 404 | Missing record |
| 409 | Conflict, where contract specifies it (assignment also permits 400 for duplicates) |
| 500 | Sanitized unexpected server/database failure |

Existing error envelope in reviewed routes: expected errors range from `{ "error": { "code": "...", "message": "..." } }` for safe validation/auth/centralized errors to `{ "message": "...", "error": "..." }` in older controllers; successful responses are endpoint-specific (`data`, `success + data`, or named top-level fields). Preserve paths, methods, authorization, types, envelopes, filters and pagination when integrating. Verify against routes/controllers/validators and tests; do not presume uniform contracts across modules.

### Authentication, authorization and operational security

Global security headers, CORS, no-cache policy and the 100 KiB JSON parser run before routes. Protected operations authenticate before authorization and validation. The current database role, account and linked Staff state, auth version and session are checked on each request; role permissions do not replace record-level checks. Controllers return safe fields; services own business rules, locks and transaction boundaries. Several newer controller/validator paths use `markSafeApplicationError` plus `getSafeApplicationError` so only trusted errors retain codes; older route groups may differ and `sanitizeErrorResponses` covers selected mounts.

Current route-specific RBAC summary (subject to route filters and service scope): member list/detail Admin/Receptionist/Accountant (Trainer excluded); member profile/status Admin/Receptionist; registration/renewal/switch/settlement require subscription create plus payment create for settlement; subscription read Admin/Receptionist/Accountant and write/update Admin/Receptionist; payment read/create Admin/Receptionist/Accountant and settlement also subscription create; daily-pass plan read Admin/Receptionist/Accountant and write Admin; promotion read Admin/Receptionist/Accountant and write Admin; trainer read Admin/Receptionist/Trainer (self) and write Admin; gym attendance Admin/Receptionist; staff attendance Admin; class-schedule read Admin/Receptionist (Trainer filtered out) and write Admin; booking read Admin/Receptionist/Trainer (Trainer own classes), create/cancel Admin/Receptionist; class-attendance read Admin/Receptionist/Trainer (own classes) and write Admin/Receptionist. The canonical `src/constants/rbac/permissions.js` remains the source of constants.

Refresh and logout use an HttpOnly, `SameSite=Lax` cookie scoped to `/api/auth`, with `Secure` in production. Exact-origin CORS and a CSRF header protect browser login, refresh and logout. Refresh tokens are hashed and rotated; replay revokes the token family. Ordinary linked Staff deactivation revokes sessions and increments `authVersion`; reactivation requires a new login. See the [authentication API](../api/authentication.md) and [Staff API](../api/staff-management.md) for contracts.

Rate limits are per-IP and in memory: login 20 and refresh 60 requests per five minutes. They reset on restart and do not coordinate instances; only explicitly trusted proxies may supply client addresses. Staff images are private files, not public static assets. Filesystem updates and database transactions are not fully atomic; uncertain outcomes may leave an orphan rather than delete a referenced image. Production deployment needs HTTPS, least-privilege database access, private network controls, restricted file permissions and coordinated, tested database and image backups.

## Integrity and compatibility

Use transactions for multi-step writes and relevant locks for concurrent changes. Preserve historical records and applied prices/discounts. Current reporting fixes use integer-cent arithmetic and reject unsafe numeric output; full BIGINT/DECIMAL wire representation is a deferred compatibility decision. Do not silently convert IDs to strings or change response shape.

## Setup and verification

Use existing README and database setup guide for environment setup. Standard commands: `npm ci`, `npm run db:migrate`, `npm run db:seed`, `npm run dev`. Standard seed initializes roles only. Optional sample loading is documented in `docs/guides/database-setup.md`; it is not required infrastructure. Never seed fictional financial records into important/shared databases.

Run `npm test` and `npm run test:db`. Database integration tests roll back migrations and delete data: run only with the verified isolated disposable test target. Use local credentials/configuration, not machine-specific paths or secrets in committed docs. Test actual frontend workflows separately. Keep security scanning and Git diff checks in the integration process.

The database-independent suite uses mocks where appropriate; it cannot prove real MySQL locks or constraints. The guarded MySQL suite requires an empty, distinct, loopback test database, checks the selected database and refuses unexpected tables or data. It applies and rolls back migrations and removes its own schema objects on success. It never drops the database and cannot validate production transport, credentials or backups. See [database setup](../guides/database-setup.md#guarded-database-integration-tests) and [development workflow](../guides/development-workflow.md#testing-expectations).

For documentation changes check links and `git diff --check`; for behavior run focused tests and `npm test`; for schema, transactions or concurrency also run the guarded MySQL suite. Security and dependency changes need their relevant checks. See [Business rules](BUSINESS_RULES.md), [Modules](MODULES.md) and [Project state](PROJECT_STATE.md) for policy, interfaces and limitations.
