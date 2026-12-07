# Getting started

This is the primary setup guide for contributors working on a gym-management module. Complete these steps before adding a route, controller, validator, or service. Detailed database, API, and middleware references are linked where needed; you do not need to read them before starting the backend.

## 1. Install required software

- Node.js 24 LTS. Node.js 24 is the verified major version; later major versions have not been verified.
- MySQL 8.4 or a compatible local MySQL installation.
- Git.

## 2. Clone the project and install dependencies

From a terminal, replace `<repository-url>` with the project repository URL:

```bash
git clone <repository-url>
cd otm_gym_final_project/backend
npm ci
```

`npm ci` installs the exact dependency versions recorded in `package-lock.json`.

## 3. Create the local development database

Use phpMyAdmin or a local MySQL client to create the development database:

```sql
CREATE DATABASE IF NOT EXISTS `otm_gym_dev`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;
```

`CREATE DATABASE IF NOT EXISTS` does not clear an existing database. Use the [database setup guide](database-setup.md) if you need a separate integration-test database or are joining an existing local installation.

## 4. Create and configure `.env`

Stay in `backend/`. Create `.env` only when it does not already exist.

Linux or macOS:

```bash
[ -e .env ] && echo ".env already exists; not overwritten." || cp .env.example .env
```

Windows PowerShell:

```powershell
if (Test-Path .env) { Write-Host '.env already exists; not overwritten.' } else { Copy-Item .env.example .env }
```

For a local MySQL installation that uses `root` with no password, use this development-only configuration. Do not use it for a remote or production database.

```dotenv
NODE_ENV=development
PORT=3000
CORS_ALLOWED_ORIGINS=http://localhost:5173

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=otm_gym_dev
TEST_DB_NAME=otm_gym_dev_test
DB_USER=root
DB_PASSWORD=
DB_ALLOW_PUBLIC_KEY_RETRIEVAL=false

JWT_ACCESS_TOKEN_LIFETIME=15m
REFRESH_TOKEN_LIFETIME=7d
JWT_ISSUER=otm-gym-api
JWT_AUDIENCE=otm-gym-client
```

Generate a private JWT signing value locally, then put the output in `.env` as `JWT_SECRET=<generated value>`. Do not share or commit it.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Set `JWT_SECRET` to the generated value. Keep the generated value private; do not use the placeholder in `.env.example`. The detailed [database setup guide](database-setup.md) explains password-protected local accounts and other database settings.

## 5. Verify and initialize the database

From `backend/`, run the commands in this order:

```bash
npm run db:check
npm run db:migrate
npm run db:seed
```

`db:check` verifies the connection. On an empty database it reports that migrations are still required; this is expected. `db:migrate` creates the schema, and `db:seed` adds the four fixed system roles.

## 6. Create an Admin account

Run the interactive local-development command:

```bash
npm run admin:create
```

Enter an email and an 8–128 character password when prompted. The command creates an Admin account only after the system roles have been seeded. Do not place credentials in commands, source files, or documentation.

## 7. Start the backend and check its health

Start the server:

```bash
npm run dev
```

Keep this terminal open. In a second terminal, verify the API:

Linux or macOS:

```bash
curl http://localhost:3000/api/health
```

Windows PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

Expected response:

```json
{ "status": "ok" }
```

## 8. Log in with Postman

Create a `POST` request to:

```text
http://localhost:3000/api/auth/login
```

Use these headers:

```http
Content-Type: application/json
X-CSRF-Protection: 1
```

Postman is not a browser, so it may omit `Origin`. If you add an `Origin` header, it must exactly match a value in `CORS_ALLOWED_ORIGINS`, such as `http://localhost:5173` in the example above.

Use a JSON body with the Admin email and password you entered in the CLI. Do not use these example values as credentials:

```json
{
  "email": "admin@example.test",
  "password": "<your-admin-password>"
}
```

On success, the response contains `data.accessToken` and safe user information. It also sets an HttpOnly refresh cookie. Postman can store that cookie for refresh and logout requests.

## 9. Call a protected endpoint

Copy `data.accessToken` from the login response. Create a `GET` request to:

```text
http://localhost:3000/api/auth/me
```

Set the header:

```http
Authorization: Bearer <access-token>
```

The response returns the authenticated user's safe account and role details. Do not send the refresh token manually. `POST /api/auth/refresh` and `POST /api/auth/logout` use the refresh cookie and require `X-CSRF-Protection: 1`; in an API client, preserve the cookie jar. Browser JavaScript must not manually set `Origin` or `Cookie` headers.

## Add a module safely

Reuse the existing authentication and authorization middleware. Do not create a separate login system or custom role check for a new module.

```javascript
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const PERMISSIONS = require('../constants/rbac/permissions');
```

- `authenticate` verifies the Bearer token and loads the current safe user context into `req.user`.
- `authorize(...PERMISSIONS.SOME_OPERATION)` permits only the fixed roles for that operation.
- Apply router-level authentication when every route in a module requires a signed-in user.
- Apply router-level authorization only when every route has the same policy. The implemented Staff router uses `authorize(...PERMISSIONS.STAFF_MANAGEMENT)`.
- Apply route-specific authorization when operations use different policies, for example a future module's read and create routes.
- Place the existing request validator before the controller. Validators reject invalid or unknown input.
- Keep record-level restrictions in the service. A role policy does not automatically decide whether a user may access a particular record.

Use the [middleware guide](middleware-guide.md) for complete route examples and the [Role-Permission Matrix](../project/role-permission-matrix.md) for allowed roles and Limited restrictions.

## Next references

- [Database setup](database-setup.md) — local MySQL options, migrations, test isolation, and recovery tools.
- [Authentication API](../project/authentication.md) — token, cookie, refresh, logout, CORS, CSRF, and error contracts.
- [Staff Management API](../project/staff-management.md) — implemented Staff endpoints and business rules.
- [Development workflow](development-workflow.md) — project conventions, testing expectations, and module structure.

Keep `.env`, database backups, and private uploads out of Git. Run the relevant tests for your changes and use `git diff --check` before requesting review.
