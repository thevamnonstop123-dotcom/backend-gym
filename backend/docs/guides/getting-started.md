# Getting started

## 1. Install dependencies

Use Node.js 24 or later. From the repository root:

```bash
cd backend
npm ci
```

`npm ci` installs the exact dependency versions recorded in `package-lock.json`.

## 2. Start the API

```bash
npm run dev
```

The API listens on port `3000` by default. The current endpoint is:

```bash
curl http://localhost:3000/api/health
```

Expected response:

```json
{ "status": "ok" }
```

The health endpoint does not need a `.env` file or a MySQL connection.

## 3. Run the base tests

```bash
npm test
```

These tests do not connect to MySQL. For database configuration, migrations, and optional database integration tests, follow the [database setup guide](database-setup.md).

For the current module boundaries and planned layers, see the [architecture reference](../project/architecture.md).
