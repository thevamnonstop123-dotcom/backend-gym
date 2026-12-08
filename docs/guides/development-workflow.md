# Development workflow

Use this guide when contributing to the backend. It explains the current structure and the expected path for an approved feature; it does not replace the API, database, or security reference documents. Unless a command explicitly says otherwise, run `npm` commands from `backend/`.

## First-time setup

Use the [backend README](../../README.md) as the primary onboarding procedure and the [database setup guide](database-setup.md) as the database-configuration reference. In summary:

1. From `backend/`, run `npm ci` to install the committed dependencies.
2. Create `.env` only when it does not already exist; do not overwrite local credentials.
3. Configure the required database, JWT, token, issuer, audience, and applicable CORS settings in `.env` before any database command.
4. From `backend/`, create the local development database, then run `npm run db:check`, `npm run db:migrate`, and `npm run db:seed` in that order.
5. From `backend/`, run `npm run admin:create` to provision the initial Admin account.
6. From `backend/`, start `npm run dev`, keep it running, and verify `/api/health` from a second terminal.

For safe `.env` creation, use the platform-specific commands in the backend README:

Linux/macOS:

```bash
[ -e .env ] && echo ".env already exists; not overwritten." || cp .env.example .env
```

Windows PowerShell:

```powershell
if (Test-Path .env) { Write-Host '.env already exists; not overwritten.' } else { Copy-Item .env.example .env }
```

`chmod 600 .env` is Unix security hardening, not a startup requirement. On Windows, keep the repository in a user-private directory and review filesystem access permissions instead of applying broad ACL commands. The normal npm commands are intended for Linux, macOS, and Windows PowerShell; Linux is the only platform verified in the current review. For local development or test only, a loopback MySQL account may explicitly have an empty password. Production requires a dedicated non-root account with a non-empty password and complete authentication configuration.

## Development architecture

| Area | Responsibility |
| --- | --- |
| `routes/` | Declares HTTP methods, paths, and middleware order. |
| `middleware/` | Handles shared HTTP concerns such as authentication, authorization, CSRF checks, rate limits, uploads, errors, and headers. |
| `controllers/` | Converts validated requests into service calls and formats HTTP responses. |
| `validators/` | Rejects invalid request shapes, field types, unknown fields, and unsafe query parameters. |
| `services/` | Owns business rules, transactions, persistence coordination, and record-level restrictions. |
| `models/` | Defines Sequelize mappings and associations for migrated tables. |
| `config/` | Loads validated environment, database, CORS, and runtime settings. |
| `constants/rbac/` | Defines fixed roles, API-assignable roles, and static role policies. |
| `utils/` | Provides genuinely shared helpers such as email, password, token, and safe-log utilities. |
| `scripts/` | Contains explicit operational commands such as database checks and local Admin lifecycle tools. |

A normal request moves through the application in this order. Express sends errors from middleware or controllers that call `next(error)` to the centralized error handler; a service or database exception reaches that handler when the controller passes it to `next`.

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

Controllers must stay thin. Services do not receive `req` or `res`. Authentication establishes the current account, authorization checks the current database-backed role, and services enforce state-dependent and record-level rules. Database constraints remain the final integrity check for every writer.

## Folder organization

The refactor groups related files by responsibility while retaining the MVC + Service Layer layout:

```text
src/
├── config/                 environment, Sequelize, and CORS configuration
├── constants/rbac/         roles and reusable authorization policies
├── controllers/            HTTP controllers
├── database/
│   ├── migrations/         version-controlled schema changes
│   └── seeders/            controlled initial data
├── middleware/
│   ├── auth/               authentication, authorization, CSRF, rate limits
│   └── error/              not-found and centralized error handling
├── models/                 Sequelize mappings and associations
├── routes/                 Express routers
├── scripts/                explicit operational commands
├── services/
│   └── staff/              Staff workflows and private image persistence
├── utils/                  shared pure or security helpers
└── validators/             request contracts
```

Place a future feature's route, controller, validator, and service in the matching responsibility folder. Create a feature subfolder only when several related files benefit from being grouped, as `services/staff/` does. Do not create empty placeholder folders, add a utility for domain policy, or place database writes in controllers.

## Implementing a module

1. Confirm the feature requirement, role-level policy, record-level restrictions, request fields, responses, and error cases.
2. Design data relationships and constraints. Add an approved migration and model only when a schema change is needed.
3. Add a validator with explicit allowed fields, types, lengths, and pagination bounds.
4. Implement the workflow in a service. Keep transaction boundaries, locking order, and database constraints consistent with related workflows.
5. Add a controller that maps validated input and service results to the established JSON response shape.
6. Register the route. Apply `authenticate` before `authorize`; use router-level authorization only if every endpoint shares the same policy.
7. Add database-independent tests and guarded MySQL integration tests when persistence, constraints, or concurrency change.
8. Update the API, architecture, database, and security documentation that the feature affects.
9. Review the diff and run the relevant verification before opening a pull request.

For example, a future member module may need a `members` route, controller, validator, service, model, migration, and tests. It must use an operation-specific policy from `constants/rbac/permissions.js` and enforce any Limited restrictions in the service rather than treating a role check as full record access.

## API conventions

- JSON API paths are lowercase and plural below `/api`, such as `/api/members`.
- Successful reads and updates normally return `200`; creation returns `201`; no-body deletions use `204` only when the contract requires it.
- Successful payloads use `data`; expected failures use `error.code` and `error.message`.
- Validators reject unknown body fields instead of passing them to models. Services select and serialize safe fields rather than returning sensitive model attributes.
- Authentication uses `Authorization: Bearer <access-token>` for protected routes. Role checks use the current database role, not client input or token role claims.
- Collection endpoints validate `page` and `limit`, use deterministic ordering, and return pagination metadata. See the implemented Staff and unlinked-user endpoints for current examples.

## Expected application errors

Create an expected API error only through the existing `markSafeApplicationError(error)` helper in `utils/safe-error-log.js`. Validators create a normal `Error`, set its trusted `status` and `code`, then mark that specific instance before passing it to `next`. Services and middleware follow the same pattern, usually through a small expected-error class whose constructor sets those fields and calls the helper.

The centralized error handler preserves the message only when the marked error has a code in its allowlist and a matching status. Do not mark arbitrary caught errors or reuse client-controlled messages. An unmarked error, an unknown code, or a mismatched status is logged with limited metadata and returns the generic `500 INTERNAL_SERVER_ERROR` response. This prevents database, filesystem, dependency, and other unexpected exception messages from reaching clients.

## Security responsibilities

- Keep `.env` private and untracked. Use placeholders only in examples and fixtures.
- Validate all untrusted input at the API boundary; use parameterized Sequelize operations and explicit model attributes.
- Apply server-side authentication and authorization. UI hiding is not an access-control mechanism.
- Use services for transactions and state-dependent authorization. Preserve existing lock ordering when changing related workflows.
- Use `safe-error-log` patterns for diagnostics; never log request bodies, headers, passwords, cookies, tokens, hashes, connection strings, or whole error objects.
- Keep uploads private. Do not expose `backend/uploads/staff` through static-file middleware or accept direct JSON image references.
- Review dependency changes, run the relevant tests, and do not force audit fixes without compatibility analysis.
- Review every change for credentials, tokens, generated files, and other sensitive local data before staging. Browser clients must follow the CORS, CSRF, cookie, and Bearer-token contract in the [authentication reference](../project/authentication.md).

## Git workflow

The following is a recommended workflow; project review and local development practices provide the enforcement context.

Start only from a clean working tree. For a scoped feature, the usual sequence is:

```bash
git switch main
git pull --ff-only origin main
git switch -c feat/member-management

# Make focused changes, then inspect them before staging.
git status --short
git diff --check
npm --prefix backend test

git add <reviewed-files>
git commit -m "feat: add member management foundation"
git push -u origin feat/member-management
```

Open a pull request after pushing. Describe the change, verification evidence, and known limitations in the pull request. From the repository root, use `npm --prefix backend run test:db` when a change affects migrations, constraints, transactions, or actual MySQL behavior.

Recommended branch prefixes are `feat/`, `fix/`, `refactor/`, `docs/`, `test/`, and `chore/`. These conventions improve review clarity; they are not enforced repository policies. Keep source, tests, and documentation changes focused on the same scoped work.

## Testing expectations

Run the database-independent suite for application, validation, middleware, and route changes:

```bash
npm test
```

From `backend/`, run `npm run test:db` only after preparing the separate guarded test database, and whenever migrations, constraints, transactions, or real MySQL behavior change. Use `git diff --check` for every change. The [testing strategy](../project/testing-strategy.md) explains the isolated database safeguards and recorded local security verification.

`npm run test:db` now uses a Node.js launcher that establishes `NODE_ENV=test` before configuration loads, so it is intended to run from Windows PowerShell as well as Linux and macOS terminals. Linux is the only environment verified in the current documentation review.

## Troubleshooting

- **Configuration error at startup:** check variable names against `.env.example`; do not paste `.env` values into chat, issues, or logs.
- **Migration status is unexpected:** inspect `npm run db:migrate:status` and the database guide before altering any schema. Do not use `sequelize.sync()`.
- **Database test safety rejection:** correct `NODE_ENV`, `DB_HOST`, `DB_NAME`, or `TEST_DB_NAME`; do not disable the test safeguards.
- **Authentication request returns `401`:** verify the current account, linked staff status, Bearer access token, and session state before changing code.
- **Browser request fails CORS or CSRF checks:** use an exact configured origin, credentialed request, and the required CSRF header on login, refresh, and logout.
