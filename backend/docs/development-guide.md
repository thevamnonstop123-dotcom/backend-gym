# Development and contribution guide

## Local setup

Use Node.js 24 or newer. From `backend`, run `npm ci` and then `npm run dev`. `npm ci` is the preferred clean-install command because it uses the committed `package-lock.json` exactly. Check `GET /api/health`; run `npm test` before sharing work.

The scaffold runs with no `.env` file: it defaults to port 3000 and development mode. Its Node scripts do **not** automatically read `.env`, so copying `.env.example` to `.env` does not configure the current process. Set temporary values through your shell, for example `PORT=4000 npm run dev` in bash. `.env` remains ignored for future configuration work; never commit database passwords, token keys, or production settings.

## Branches and coordination

Start from an updated main branch: fetch, switch to `main`, pull the approved remote changes, then create a focused branch. Use names such as `feat/member-management`, `fix/payment-balance`, `docs/api-contract`, or `chore/sequelize-config`. Do not rewrite or alter another developer's module without discussing the change first. Keep each pull request narrow enough to review.

## Adding a REST module

For an approved Member Management feature:

1. Agree endpoint paths, payloads, response shapes, roles, and error cases across frontend and backend work.
2. Add the input schema and route-level validation only for fields the endpoint receives.
3. Add a member route that orders auth, authorization, validation, then controller middleware.
4. Add a thin controller that calls a `member.service` method.
5. Put workflow rules, conflict translation, and transactions in the service.
6. Add/modify Sequelize models and a migration only after schema coordination.
7. Add tests for success, invalid input, forbidden access, conflicts, and persistence behavior.
8. Update the API documentation and communicate any contract change to frontend developers.

`services`, `models`, `validators`, and `utils` already exist as tracked layout directories and currently contain only `.gitkeep` markers. Git needs those markers to retain otherwise empty directories. Add a real module with the first concrete need: a service for Member workflow rules, a model after approval of the Member schema, a validator for the agreed member-create payload, and a utility only for a generic helper rather than domain policy. A `.gitkeep` file is not feature implementation.

## Tests, errors, and review

Keep HTTP/integration tests in `test/` and name them by behavior. Unit-test complex services independently when they arrive. Tests must not rely on a developer’s database unless explicitly configured as integration tests. Follow the JSON error contract and use `400`, `401`, `403`, `404`, `409`, and `500` consistently; send unexpected failures to centralized error middleware rather than responding ad hoc.

Before requesting review: rebase or merge the current approved main according to team practice, run `npm test`, manually exercise affected endpoints, inspect `git diff`, ensure `.env` and generated files are ignored, and document migrations/configuration. In the PR, explain scope, API changes, tests, risks, and coordination needed. Reviewers should check layer boundaries, validation, authorization intent, error behavior, and backward compatibility.

Frontend and backend developers should treat the API contract as shared work: agree field names, status codes, validation messages, pagination, dates/time zones, and rollout timing before implementation. Version or coordinate breaking changes rather than silently changing a response used by the React client.
