# Architecture

## Purpose and scope

OTM Gym uses a conventional MVC architecture with a Service Layer. It keeps HTTP concerns, validation, business workflows, data mapping, and operational configuration separate without introducing microservices or a separate domain framework. This is appropriate for the current single Express application and its internal staff-facing deployment.

The implemented API includes health, authentication, Admin-only account administration, and Staff Management. Future gym-operation modules will use the same boundaries but are not implemented yet.

### Rationale and trade-offs

Basic MVC alone would leave controllers responsible for multi-step business rules and transactions. The Service Layer keeps those workflows reusable and makes controllers small without adding a separate domain framework. Clean Architecture would add adapters and abstractions beyond the needs of the current application, while microservices would add deployment and coordination cost without a current operational benefit.

The current design is one application instance on a private gym LAN. HTTPS, protected configuration, MySQL access restrictions, backups, and operating-system ownership remain required deployment safeguards. Shared storage, distributed rate limiting, and multi-instance deployment are optional future scalability improvements, not current project requirements.

## Application structure

```text
src/
├── app.js                  Express application and shared middleware pipeline
├── server.js               executable HTTP listener
├── config/                 environment, database, Sequelize CLI, and CORS configuration
├── constants/rbac/         fixed roles and static authorization policies
├── controllers/            HTTP request and response mapping
├── database/               migrations and seeders
├── middleware/
│   ├── auth/               authentication, authorization, CSRF, and rate limits
│   └── error/              not-found and centralized error handling
├── models/                 Sequelize entities and associations
├── routes/                 HTTP path and middleware composition
├── scripts/                explicit connection and local administration commands
├── services/
│   └── staff/              Staff workflows and private image storage
├── utils/                  shared email, password, token, and safe-log helpers
└── validators/             request-shape validation
```

`src/app.js` creates the Express application. `src/server.js` validates required production configuration before listening. Importing `app.js` does not authenticate with MySQL, which keeps the application test suite database-independent.

## Layer responsibilities

| Layer | Responsibility |
| --- | --- |
| Routes | Define methods and paths; compose middleware in execution order. |
| Middleware | Apply reusable HTTP controls such as headers, CORS, CSRF, authentication, authorization, rate limits, upload parsing, and error handling. |
| Validators | Check request shape and explicit fields before business logic runs. |
| Controllers | Translate HTTP input into service calls and format established responses. |
| Services | Enforce business rules, record-level checks, transactions, and persistence coordination. |
| Models | Map approved schema and associations to Sequelize. |
| Migrations and seeders | Version schema changes and controlled fixed-role initialization. |
| Configuration and scripts | Load validated runtime settings and provide explicit maintenance commands. |

Controllers remain thin. Services do not receive `req` or `res`, and routes do not implement business rules. Database constraints protect integrity even when a service has already checked a condition.

## Dependency direction

Routes compose middleware, validators, and controllers. Controllers delegate business operations to services. Services own business workflows and persistence coordination; models map schema and do not depend on controllers or routes. Validators validate request data and do not implement persistence workflows. Shared utilities remain independent of feature-specific HTTP components.

Authentication middleware legitimately reads current users, roles, Staff state, and sessions from the database before it attaches `req.user`. Services may also depend on another service when that dependency represents a shared workflow and does not make an independently committed transaction. These are design rules followed by review and tests, not an automatically enforced dependency hierarchy.

## Request lifecycle

```mermaid
flowchart LR
    Client[Client] --> Shared[Global middleware<br/>headers, CORS, cache policy, JSON parsing]
    Shared --> Route{Route selection}

    Route --> Public[Public route]
    Public --> PublicChecks[Route middleware<br/>for example rate limit or CSRF]
    PublicChecks --> PublicValidator[Validator when input is accepted]

    Route --> Protected[Protected route]
    Protected --> Authenticate[Authenticate]
    Authenticate --> Authorize[Authorize when required]
    Authorize --> ProtectedValidator[Validator when required]

    PublicValidator --> Controller[Controller]
    ProtectedValidator --> Controller
    Controller --> Service[Service and transaction workflow]
    Service --> Model[Sequelize model]
    Model --> Database[(MySQL)]
    Controller --> Success[HTTP response]

    Shared -. next(error) .-> ErrorHandler[Centralized error handler]
    PublicChecks -. next(error) .-> ErrorHandler
    PublicValidator -. next(error) .-> ErrorHandler
    Authenticate -. next(error) .-> ErrorHandler
    Authorize -. next(error) .-> ErrorHandler
    ProtectedValidator -. next(error) .-> ErrorHandler
    Service -. throws .-> Controller
    Controller -. next(error) .-> ErrorHandler
    ErrorHandler --> Failure[Safe error response]
```

For a protected route, `authenticate` verifies the access token and then rechecks the current user, role, optional Staff employment state, authentication version, and session from MySQL. `authorize` evaluates a fixed allowed-role policy against that current role. A service still enforces resource ownership and Limited-access restrictions for future modules.

The error handler returns explicit validated application errors in the established JSON format. Unexpected errors receive a generic server response in every environment. Sanitized diagnostics use a small allowlisted logging helper rather than logging whole error objects or request data.

## Implemented API surface

| Area | Implemented endpoints |
| --- | --- |
| Health | `GET /api/health` |
| Authentication | `POST /api/auth/login`, `/refresh`, `/logout`, `/logout-all`; `GET /api/auth/me` |
| Account administration | `POST /api/users`, `GET /api/users/unlinked`, `GET /api/roles` |
| Staff Management | Create, list, retrieve, replace employment data, change ordinary role, assign an account, change employment status, and upload, retrieve, or remove a private image under `/api/staff` |

All account-administration and Staff Management routes are Admin-only. API account creation and Staff account assignment permit only Receptionist, Trainer, and Accountant roles. Admin accounts are created and managed through the restricted interactive local CLI. See the [Staff Management API](staff-management.md) for endpoint contracts and restrictions.

## Authentication, authorization, and state

The four system roles are `Admin`, `Receptionist`, `Trainer`, and `Accountant`. The current database role is used for every protected request, so an ordinary role change affects subsequent requests without reissuing an access token. There is no implicit Admin bypass.

`users.status` and `staff.status` are independent. An active user without Staff can authenticate. An inactive linked Staff record prevents login, refresh, and protected access. Deactivating ordinary linked Staff revokes active sessions and increments the linked user's `authVersion` in one transaction. Reactivation requires a fresh login and never restores revoked sessions. API mutations involving Admin accounts are prohibited.

The session workflows use transactions and consistent entity ordering where they lock related data. Login, refresh rotation, logout, logout-all, Staff account linking, role changes, and status changes revalidate relevant state inside their transactions. The [authentication reference](authentication.md) and [Staff Management API](staff-management.md) record API behavior and remaining concurrency limitations.

## Transaction ownership

Transaction boundaries belong to service-level business workflows, not routes or controllers. For Staff creation with a new linked account, the Staff service hashes the password before opening a transaction, then checks and locks the requested account email and role, creates the User, and creates the linked Staff row in the same managed Sequelize transaction. If the callback completes, Sequelize commits; if a check or write fails, it rolls back both database writes so no new account is left without its Staff link.

Database transactions cannot make filesystem operations fully atomic. The image workflow therefore preserves a possible orphan file after an uncertain commit rather than risk deleting a file that may still be referenced. This documented limitation remains preferable to incorrectly claiming atomic database-and-filesystem replacement.

## Database and private files

Runtime code and Sequelize CLI derive their connection settings from the same environment configuration. Constructing the shared Sequelize instance does not connect; `npm run db:check` explicitly authenticates and closes the connection. Schema changes use migrations, never `sequelize.sync()`.

Staff profile images are decoded, normalized to generated WebP files, and kept under the private `backend/uploads/staff` directory. The directory is not mounted as public static content. The database stores a generated relative reference only; authenticated Admin requests retrieve image data through the API. A database transaction cannot make filesystem replacement fully atomic, so the image service favors keeping a possible orphan file over deleting a file that could still be referenced after an uncertain commit outcome.

## Testing boundaries and trade-offs

`test/` contains database-independent Node.js tests grouped by feature and security concern. `database-tests/` is a separately invoked, guarded MySQL suite that uses only a configured disposable test database. This division keeps ordinary feedback fast while testing migrations, constraints, and selected transactional behavior against MySQL.

The application deliberately uses one process, in-memory authentication rate limits, local private image storage, and fixed role policies because they fit the current private-LAN scope. Frontend CSP and feature-specific record-level authorization remain future-feature work. Deployment safeguards and optional future scaling concerns are documented in [known limitations](known-limitations.md).
