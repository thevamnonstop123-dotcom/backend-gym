# OTM Gym backend

This directory is the REST API foundation for the OTM Gym Subscription Management System. It is intentionally small: it establishes the application boundary, HTTP conventions, testing approach, and architecture that developers can extend for members, plans, subscriptions, payments, attendance, staff, and authentication.

The backend owns API behavior, validation, business workflows, access control (when added), and persistence coordination. The React/Vite application is a separate client; it should consume agreed API contracts rather than duplicate backend rules.

## Stack and approach

- Node.js 24 and Express 5
- JavaScript with CommonJS modules
- Traditional MVC plus a Service Layer
- Node's built-in test runner and `fetch`
- Planned: MySQL 8.4 and Sequelize 6, after schema approval

The application is created in `src/app.js`; it never starts a listener itself. `src/server.js` is the only executable entry point. That separation makes tests able to import the app without opening a fixed port.

## Install and run

From this `backend` directory:

```bash
npm ci
npm run dev
```

Use `npm ci` for a normal clean install because `package-lock.json` is committed and it installs the exact locked dependency tree. Use `npm install` only when intentionally changing dependencies and regenerating the lockfile. `npm run dev` uses Node's watch mode. For a normal process, run `npm start`. Run automated tests with `npm test`.

This scaffold works without an `.env` file: `PORT` defaults to `3000` and `NODE_ENV` defaults to `development`. The current scripts do **not** load `.env` automatically. To set a variable for one command, use your shell (for example, `PORT=4000 npm run dev` in bash). A future configuration decision may add an environment-file loader; until then, copying `.env.example` to `.env` has no effect by itself. Do not commit `.env` or real credentials.

## Current endpoint

```http
GET /api/health
```

It returns `200 OK`:

```json
{ "status": "ok" }
```

An unknown route below `/api` returns a JSON `404`, for example:

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "No API route matches GET /api/members."
  }
}
```

## Directory structure

### Implemented now

```text
backend/
├── src/
│   ├── app.js                 Express configuration, exported for tests
│   ├── server.js              listener entry point
│   ├── config/                environment and future infrastructure configuration
│   ├── controllers/           HTTP request/response handlers
│   ├── middleware/            shared HTTP processing and error handling
│   ├── models/                tracked placeholder; future Sequelize entity mappings
│   ├── routes/                paths, methods, middleware composition
│   ├── services/              tracked placeholder; future business workflows
│   ├── utils/                 tracked placeholder; future generic helpers
│   └── validators/            tracked placeholder; future request schemas
├── test/                      black-box/integration tests
├── docs/                      architecture and team guides
├── .env.example               safe environment-variable template
└── package.json
```

`src/config`, `src/controllers`, `src/middleware`, and `src/routes` exist because the health endpoint uses them today. `test` exists because the health endpoint has an integration test. `docs` and `.env.example` document current engineering decisions and supported process configuration.

### Present folders with planned implementation

`src/services`, `src/models`, `src/validators`, and `src/utils` exist to establish the agreed project layout, but each currently contains only a `.gitkeep` file. No implementation modules from these layers are part of the scaffold: `/api/health` has no business workflow, approved database schema, endpoint-specific request contract, or shared generic helper.

Git does not track empty directories. Each `.gitkeep` is a conventional empty marker file that lets Git retain the intended directory until the team adds its first real module. It does not indicate that the layer is implemented.

Add a real module to each directory only with its first real use:

| Folder | Responsibility and when to add a module | OTM Gym example |
| --- | --- | --- |
| `src/services` | Holds workflows, business policy, transactions, and persistence coordination; add one when an operation goes beyond HTTP translation. | `member.service.js` creates a member and enforces an approved subscription rule. |
| `src/models` | Holds approved Sequelize entity mappings and associations; add one after the MySQL schema is approved. | `member.model.js` maps the approved Member table and its associations. |
| `src/validators` | Holds reusable request-input schemas; add one when an endpoint has an agreed contract. | `member.schema.js` validates name, email, and an agreed phone format for `POST /api/members`. |
| `src/utils` | Holds small, domain-independent, reusable pure helpers; add one only when a genuine shared helper exists. | A formatter for a known decimal representation—not payment policy or attendance eligibility. |

As features are approved, add a route under `src/routes`, its controller under `src/controllers`, and the corresponding implementation module only when the table above applies. Do not treat `.gitkeep` folders as completed features.

## API conventions

Use plural, lowercase resource nouns beneath `/api`: `/api/members`, `/api/membership-plans`, and `/api/subscriptions`. Use HTTP methods for intent (`GET`, `POST`, `PATCH`, `DELETE`), JSON request and response bodies, and appropriate status codes. Successful creation should normally be `201`; successful reads and updates are normally `200`; deletion may be `204` where no response body is needed.

Errors use `{ "error": { "code", "message" } }`. Do not expose database errors, stack traces, tokens, or secrets. The central error handler suppresses internal details for unexpected production failures.

## Scope today and planned work

Implemented: Express startup, JSON parsing with a 100 KB limit, validated port configuration, health route/controller, unknown API handling, centralized error handling, and integration tests. Planned—not implemented—are authentication, RBAC, member workflows, Sequelize models, MySQL configuration, migrations, and all business modules.

Treat client data as untrusted, validate it at the boundary, keep secrets outside version control, use parameterized ORM/database operations when persistence arrives, and log production failures without logging credentials or payment data.

## Engineering documentation

- [Architecture](docs/architecture.md): boundaries, dependency direction, and future persistence.
- [Request lifecycle](docs/request-lifecycle.md): the path of a future member request.
- [Validation guide](docs/validation-guide.md): validation layers and normalization.
- [Development guide](docs/development-guide.md): onboarding and contribution workflow.
