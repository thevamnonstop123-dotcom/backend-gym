# Development workflow

## 1. Prepare the backend

```bash
cd backend
npm ci
npm test
```

Use `npm run dev` while working on the API. Configure `.env` and run `npm run db:check` before work that needs MySQL; see [database setup](database-setup.md).

## 2. Keep a change focused

Work on one approved feature or fix at a time. Before requesting review, inspect the changed files and run the checks relevant to the change:

```bash
git diff --check
npm test
```

Run `npm run test:db` only when database integration behavior changes and a separate test database is configured.

## 3. Add an approved API feature

For a future member-management feature:

1. Agree the endpoint path, payload, responses, error cases, and access rules.
2. Add a route and keep its controller focused on HTTP input and output.
3. Add a validator when the endpoint has an agreed request contract.
4. Add a service when the feature has workflow rules, transactions, or persistence coordination.
5. Add or update a model only after its database table and migration are approved.
6. Add tests and update the relevant documentation.

The `services`, `models`, `validators`, and `utils` directories contain the implemented authentication and account-creation modules. Add future modules only when a feature needs their responsibility; see the [architecture reference](../project/architecture.md).

Use application-level middleware for shared configuration. Apply `router.use(authenticate)` once for a protected module. Use router-level authorization only when every route shares a policy, for example `router.use(authorize(...PERMISSIONS.STAFF_MANAGEMENT))`. When operations differ, keep the policy on each route:

```javascript
router.get('/', authorize(...PERMISSIONS.MEMBER_READ), listMembers);
router.post('/', authorize(...PERMISSIONS.MEMBER_CREATE), createMember);
```

Policies enforce role-level access. Services must still enforce Limited record ownership and business rules.

## 4. Handle schema changes deliberately

Create a version-controlled migration for an approved schema change, inspect it, then use the documented migration commands. Do not use `sequelize.sync()`, reset a shared database, or manually alter shared tables. The [database design reference](../project/database-design.md) explains the migration and seeding policy.
