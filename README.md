# OTM Gym backend

OTM Gym Backend is an Express API using Sequelize 6, MySQL 8.4, and Node.js 24. It includes authentication and fixed-role authorization, Staff Management and trainers, membership plans and membership settings, member registration and lifecycle workflows, subscriptions and plan switching, manual and partial payment settlement, receipts, daily-pass plans and transactions, promotions, member/class/booking/gym/staff attendance, gym classes and bookings, History & Analytics, equipment, expenses and financial reports. The physical baseline is 24 migrations and their shared Sequelize models. Integrated routes do not by themselves establish acceptance of every assignment workflow; see [Project state](docs/context/PROJECT_STATE.md) for current evidence and unresolved items. The React frontend is maintained in a separate repository and is not included here.

## Prerequisites

- Node.js 24 LTS. The project declares `>=24.0.0`; compatibility with later major Node.js releases has not been verified.
- MySQL 8.4 for database-backed commands.
- A local development database and a separate empty test database when running `npm run test:db`.

## Quick start — API health check

From this directory:

```bash
npm ci
npm run dev
```

`npm run dev` is a persistent server process. Keep it running, then open a second terminal and run a health check:

Linux or macOS:

```bash
curl http://localhost:3000/api/health
```

Windows PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

`npm ci` installs the dependency versions committed in `package-lock.json`. The health endpoint works without `.env` or MySQL when `NODE_ENV` is absent because the application starts in development mode. Configure `.env` before using authentication, database, migration, administrative, or database-test commands. The npm commands below are intended for Linux, macOS, and Windows PowerShell except where a shell limitation is noted.

## First-time local setup

1. Clone this standalone repository, then install committed dependencies:

   ```bash
   git clone <repository-url> backend-gym
   cd backend-gym
   npm ci
   ```

2. Create `.env` only when it does not already exist:

   Linux/macOS terminal:

   ```bash
   [ -e .env ] && echo ".env already exists; not overwritten." || cp .env.example .env
   ```

   Windows PowerShell:

   ```powershell
   if (Test-Path .env) { Write-Host '.env already exists; not overwritten.' } else { Copy-Item .env.example .env }
   ```

3. Create the local development database:

   ```sql
   CREATE DATABASE IF NOT EXISTS `otm_gym_dev`
     CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
   ```

   `CREATE DATABASE IF NOT EXISTS` does not change an existing database's collation. All application tables and ordinary character columns require `utf8mb4_general_ci`; the two authentication token columns retain `ascii_bin`. The guarded migration command refuses an incompatible database default. Existing databases require a separate backup, collision assessment and conversion plan.

4. Configure `.env` before running database commands. Supply the required database settings, JWT secret, token settings, issuer, audience, and applicable CORS settings. See the [database setup guide](docs/guides/database-setup.md) for safe local MySQL account options and troubleshooting.

5. Generate a private JWT signing secret and place it only in `JWT_SECRET` in `.env`:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

6. Restrict access to `.env` as local security hardening. This is not an application startup requirement:

   Linux/macOS:

   ```bash
   chmod 600 .env
   ```

   Windows: keep the repository in a user-private directory and use appropriate filesystem access permissions. Do not apply broad ACL commands without reviewing their effect on the local account.

7. Verify configuration and initialize the development database:

   ```bash
   npm run db:migrate
   npm run db:seed
   npm run db:check
   ```

   `npm run db:migrate` first checks the database default before invoking the migration CLI. `npm run db:check` authenticates and verifies all application table and character-column collations after migration; missing tables or incompatible collations cause a failure. Run migrations before seeding. Use `npm run db:migrate:status` whenever you need to inspect migration state.

8. Create an initial Admin account through the trusted local CLI:

   ```bash
   npm run admin:create
   ```

9. Start the API and verify it from a second terminal:

   ```bash
   npm run dev
   ```

   Linux/macOS:

   ```bash
   curl http://localhost:3000/api/health
   ```

   Windows PowerShell:

   ```powershell
   Invoke-RestMethod http://localhost:3000/api/health
   ```

Use the [database setup guide](docs/guides/database-setup.md) for supported passwordless loopback development, migration compatibility, production account separation, and database-test safeguards.

## Test authentication with Postman

Create `POST http://localhost:3000/api/auth/login` with `Content-Type: application/json` and `X-CSRF-Protection: 1`. Use the Admin email and password created by `npm run admin:create`. The JSON body is:

```json
{ "email": "admin@example.test", "password": "<your-admin-password>" }
```

The response contains `data.accessToken` and sets an HttpOnly refresh cookie. Use `Authorization: Bearer <access-token>` for `GET /api/auth/me`. Do not put real credentials in Postman collections that you share.

## Available commands

Run these from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the API with Node watch mode. |
| `npm start` | Start the API normally. |
| `npm test` | Run database-independent application tests. |
| `npm run test:db` | Run guarded MySQL integration tests against `TEST_DB_NAME`. |
| `npm run db:check` | Verify connectivity, Staff schema and application collations without writing data; mismatches fail. |
| `npm run db:migrate:status` | Show Sequelize migration status. |
| `npm run db:migrate` | Check the database default, then apply approved migrations. |
| `npm run db:seed` | Add missing fixed system roles. |
| `npm run admin:create` | Interactively create a local-development Admin account. |
| `npm run admin:deactivate` | Interactively deactivate an Admin account while preserving at least one eligible Admin. |
| `npm run admin:reactivate` | Interactively reactivate an Admin account. |
| `npm run auth:revoke-all:dry-run` | Read-only local report before global session revocation. |
| `npm run auth:revoke-all` | Interactively revoke all local-development sessions after a reviewed dry run. |

`admin:create`, `admin:deactivate`, `admin:reactivate`, and `auth:revoke-all` are deliberately limited local-development tools. Do not treat them as production administration procedures. The global revocation command requires a stopped backend server, an interactive terminal, and the exact confirmation described in the [authentication documentation](docs/api/authentication.md).

## Common setup issues

- **Health works but database commands fail:** create `.env`, verify the local MySQL service, then run `npm run db:check`.
- **RSA public-key retrieval error:** use `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` only for a loopback development or test database when required by local MySQL authentication. Never use it for remote or production connections.
- **Staff schema compatibility warning:** do not alter tables manually. Follow the existing-installation guidance in the [database setup guide](docs/guides/database-setup.md).
- **Database tests refuse to run:** configure a separate empty database named by `TEST_DB_NAME`, and configure `DB_HOST` as a loopback host. The suite intentionally refuses development, remote, populated, and unexpected databases.

## Documentation

### Project context

- [Project state](docs/context/PROJECT_STATE.md) — integration snapshot, evidence, limitations and next steps.
- [Product requirements](docs/context/PRD.md) — assignment scope, priorities and deliverables.
- [Business rules](docs/context/BUSINESS_RULES.md) — official rule IDs, the role-permission matrix and pending choices.
- [Architecture](docs/context/ARCHITECTURE.md) — system boundaries, security and data.
- [Modules](docs/context/MODULES.md) — ownership evidence, dependencies and current route prefixes.
- [Baka integration handover](docs/integration/BAKA_HANDOVER.md) — confirmed defects, corrections, evidence and unresolved lifecycle questions.
- [Project11 integration handover](docs/integration/PROJECT11_HANDOVER.md) — trainers, bookings, attendance and Project11 source integration.

The original assignment PDF is maintained separately because it contains personal information. Treat it as the requirements authority; verify unclear Burmese wording with a human reader.

### Guides

- [Database setup and model associations](docs/guides/database-setup.md)
- [Development workflow, testing and security checks](docs/guides/development-workflow.md)

### API reference

- [Authentication and account administration](docs/api/authentication.md)
- [Staff Management](docs/api/staff-management.md)
- [Trainer management](docs/api/trainers.md)
- [Members, registration, renewal, plan switching and settlement](docs/api/members-and-lifecycle.md)
- [Membership plans, membership settings and aliases](docs/api/membership-plans-and-settings.md)
- [Subscriptions](docs/api/subscriptions.md)
- [Payments, settlement and receipts](docs/api/payments-and-receipts.md)
- [Daily-pass plans and daily-pass transactions](docs/api/daily-passes.md)
- [Promotions](docs/api/promotions.md)
- [Class schedules, bookings, gym attendance and class attendance](docs/api/class-bookings-attendance.md)
- [History & Analytics](docs/api/history-analytics.md)
- [Equipment, expenses and reports](docs/api/equipment-expenses-reports.md)

The API references document the current mounted routes and current working-tree behavior as of the documentation checkpoint; they do not replace route, controller, validator and service source. Some documents record response-envelope differences and known limitations rather than presenting a uniform contract. Browser end-to-end acceptance and live MySQL verification after the latest changes remain outstanding; see [Project state](docs/context/PROJECT_STATE.md).
