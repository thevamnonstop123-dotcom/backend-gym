# Known limitations

## Current implementation boundary

The database foundation is complete: four migrations define `roles`, `users`, `staff`, and `auth_sessions`, and a seeder initializes the four system roles. DB-008 recorded verified database connectivity, 20 passing base tests, and 11 passing database integration tests.

The authentication foundation is implemented: login, access-token verification, refresh-token rotation and reuse detection, logout, logout-all, current-user lookup, fixed-role authorization, and Admin-only account creation. Sequelize models exist for all four database tables. The `auth_sessions` table stores token hashes only.

User account status and staff employment status are independent. Authentication blocks login, refresh, and protected access for an inactive linked staff record. Ordinary staff deactivation revokes sessions and increments `authVersion`; reactivation requires a fresh login and does not restore revoked sessions. Admin-linked staff status changes remain prohibited; trusted local CLI commands manage Admin activation/deactivation and preserve at least one eligible Admin. Module-specific role rules and record-level restrictions from the [Role-Permission Matrix](role-permission-matrix.md) remain planned.

Authentication unit tests use mocked Sequelize dependencies. The guarded MySQL integration suite verifies migrations, database constraints, Admin lifecycle serialization, and Staff account-linking races. Real-MySQL refresh/logout concurrency testing remains outstanding.

Refresh and logout use an HttpOnly, `SameSite=Lax`, `/api/auth`-scoped cookie, with `Secure` enabled in production. Before deploying a cross-site frontend, define and implement an origin/CSRF protection strategy; frontend authentication integration is not implemented.

The roles seeder is intentionally non-reversible because it cannot reliably identify only the role records it created while preserving foreign-key safety. MySQL DDL can auto-commit, so a failed migration must be inspected rather than assumed to have rolled back fully.

## Dependency audit snapshot

The DB-008 `npm audit` review reported seven moderate findings: two runtime findings involving Sequelize 6 and its transitive `uuid` dependency, plus five findings in development tooling used by Sequelize CLI.

The runtime advisory is [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq), which concerns a missing buffer bounds check in specific UUID APIs. The review found that the application does not directly use the affected UUID API. The development-tooling advisory identifiers reported by npm are [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), and [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4).

The current policy is to temporarily accept the documented development risk while retaining Sequelize 6. Do not downgrade Sequelize or use forced audit fixes. Reassess supported remediation before production deployment.

## Local-only database safeguards

`DB_ALLOW_PUBLIC_KEY_RETRIEVAL` is disabled by default. It may be set to `true` only for a loopback development or test database when local MySQL authentication requires untrusted RSA public-key retrieval. It is rejected for remote and production configurations. This option is a local-development compatibility measure, not a production security control.

Database integration tests require a separately configured, empty loopback test database. Their safeguards reduce the risk of modifying the development database, but the tests cannot validate production credentials, remote-host transport security, or production data behavior. Follow the [database setup guide](../guides/database-setup.md) and [testing strategy](testing-strategy.md) before running them.

## Local Staff image storage

Staff profile images use local disk storage only. A database transaction cannot make a filesystem replacement or cleanup fully atomic: after an uncertain database commit outcome, the service conservatively retains a newly processed file rather than risking deletion of a referenced image. Production deployment requires persistent shared storage, backup of `backend/uploads/staff`, and an operational process for reconciling orphan files.
