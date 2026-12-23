# Development workflow

Use this guide when contributing to the standalone `backend-gym` repository. It explains the current structure and expected path for an approved feature. Run npm commands from the repository root. For first-time setup, use the [README](../../README.md).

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
2. Reuse the 24 shared Sequelize models in [model and association guidance](database-setup.md#models-and-associations). Add a migration and model only when an approved schema change needs one.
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
- Keep uploads private. Do not expose `uploads/staff` through static-file middleware or accept direct JSON image references.
- Review dependency changes, run the relevant tests, and do not force audit fixes without compatibility analysis.
- Review every change for credentials, tokens, generated files, and other sensitive local data before staging. Browser clients must follow the CORS, CSRF, cookie, and Bearer-token contract in the [authentication reference](../api/authentication.md).

## Git workflow

The following is a recommended workflow; project review and local development practices provide the enforcement context.

Start only from a clean working tree. For a scoped feature, the usual sequence is:

```bash
git switch team/branch
git pull --ff-only origin team/branch
git switch -c feat/member-management

# Make focused changes, then inspect them before staging.
git status --short
git diff --check
npm test

git add <reviewed-files>
git commit -m "feat: add member management foundation"
git push -u origin feat/member-management
```

Open a pull request after pushing. Describe the change, verification evidence, and known limitations in the pull request. Use `npm run test:db` when a change affects migrations, constraints, transactions, or actual MySQL behavior.

Recommended branch prefixes are `feat/`, `fix/`, `refactor/`, `docs/`, `test/`, and `chore/`. These conventions improve review clarity; they are not enforced repository policies. Keep source, tests, and documentation changes focused on the same scoped work.

## Testing expectations

Run the database-independent suite for application, validation, middleware, and route changes:

```bash
npm test
```

Run `npm run test:db` only after preparing the separate guarded test database, and whenever migrations, constraints, transactions, or real MySQL behavior change. Use `git diff --check` for every change. The [testing strategy](../context/ARCHITECTURE.md#setup-and-verification) explains the isolated database safeguards and recorded local security verification.

`npm run test:db` now uses a Node.js launcher that establishes `NODE_ENV=test` before configuration loads, so it is intended to run from Windows PowerShell as well as Linux and macOS terminals. Linux is the only environment verified in the current documentation review.

## Troubleshooting

- **Configuration error at startup:** check variable names against `.env.example`; do not paste `.env` values into chat, issues, or logs.
- **Migration status is unexpected:** inspect `npm run db:migrate:status` and the database guide before altering any schema. Do not use `sequelize.sync()`.
- **Database test safety rejection:** correct `NODE_ENV`, `DB_HOST`, `DB_NAME`, or `TEST_DB_NAME`; do not disable the test safeguards.
- **Authentication request returns `401`:** verify the current account, linked staff status, Bearer access token, and session state before changing code.
- **Browser request fails CORS or CSRF checks:** use an exact configured origin, credentialed request, and the required CSRF header on login, refresh, and logout.

## Middleware and security checks

For protected routers, run `authenticate` before `authorize`, then route validators and controllers. Use `PERMISSIONS` for role-level policy and enforce Limited ownership/relevance checks in services. Controllers use the safe `req.user` context and return explicit serializers. Staff image authentication and authorization run before multipart parsing. The [authentication API](../api/authentication.md) records Bearer-free login/refresh/logout CSRF, cookie and rate-limit requirements; the [Staff API](../api/staff-management.md) records image and lifecycle contracts.

The shared error handler emits safe `{ "error": { "code": "...", "message": "..." } }` responses: authentication failures use 401, forbidden roles 403, validation 400, oversized JSON 413, and unexpected failures sanitized 500. Image limits and rate limits retain their documented 413 and 429 codes. Never trust client-provided roles, return whole model instances, or log request bodies, credentials or tokens.

Run the optional staged repository check with `hooks/pre-commit` after installing Gitleaks 8.30.1 or newer. The version-controlled hook is not automatically installed and must not replace an existing hook workflow without review. `bash scripts/verify-secret-scanning.sh` runs the isolated control regression suite without scanning local `.env` files. Keep `.env`, uploads, dependencies, private keys, `docsSecure/` and `docs/superpowers/` out of the index. If a real credential was exposed, remove it from the index and rotate it; do not add a broad scanner exception. These scans do not prove all secrets were found.
