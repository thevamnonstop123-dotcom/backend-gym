# Known limitations

This document records verified scope boundaries and operational work that remains outside the current backend implementation. It is not a claim that the application is production-ready or completely secure.

## Implementation boundary

The backend implements database migrations and role seeding; authentication; fixed-role authorization; Admin-only account administration; Staff Management; private Staff images; CORS, CSRF checks, authentication rate limits, security headers, and safe errors. Automated secret scanning was performed locally during development.

The React frontend, other gym-operation modules, module-specific record-level authorization, deployment TLS, reverse-proxy configuration, and production backup/recovery procedures remain outside the implemented scope. The current design is a single application instance on a private gym LAN; shared upload storage and distributed rate limiting are optional future scalability improvements, not current requirements. The [Role-Permission Matrix](role-permission-matrix.md) remains the source of truth for the planned feature policies and Limited restrictions.

## Authentication and session retention

User account status and Staff employment status are independent. Inactive linked Staff cannot log in, refresh, or use protected routes. Ordinary Staff deactivation revokes sessions and increments `authVersion`; reactivation requires fresh login and never restores old sessions. Admin lifecycle changes are restricted to local interactive CLI tools.

Expired and revoked session rows are retained for replay detection and audit evidence. Their retention period and cleanup process are intentionally deferred until operational evidence requirements are defined.

Refresh and logout use an HttpOnly, `SameSite=Lax`, `/api/auth`-scoped cookie; `Secure` is enabled in production. Exact-origin CORS and a required CSRF header protect browser login, refresh, and logout requests. These controls do not replace HTTPS, controlled frontend deployment, or server-side authorization.

## Deployment and operational controls

Authentication rate limits are in-memory and per IP: login allows 20 attempts and refresh allows 60 within five minutes. Counters reset on restart and do not coordinate across instances. Legitimate users behind one shared address share a counter. A reverse proxy must be explicitly and narrowly trusted before forwarded client addresses can be used.

Helmet protects API responses, but API CSP does not protect a future React document. The frontend must receive its own CSP and XSS review. Protected image retrieval uses authorized API requests; images are not public static assets.

Private Staff image storage uses local disk. Database transactions cannot make image replacement and filesystem cleanup fully atomic. After an uncertain commit result, the service may retain an orphan file rather than risk deleting a referenced image. For the current single-instance private-LAN design, persistent local storage with restricted access, protected backups, tested restoration, and operational maintenance is sufficient. Shared storage and distributed coordination are optional future scalability improvements.

The image service applies restrictive permissions when it creates new storage directories and files. It does not automatically change ownership or permissions on existing directories or files. Deployment must verify ownership and existing permissions, and must review Windows ACLs where applicable.

Database configuration cannot verify effective grants, firewall controls, remote TLS, service-account ownership, or backup quality. Production requires least-privileged runtime and migration accounts, private-LAN restrictions, HTTPS, protected backups, and tested restoration. The guarded database suite does not validate production credentials, remote transport, or production data behavior.

The global session-revocation CLI is deliberately limited to local `otm_gym_dev` on a loopback host. It cannot prove that another writer is stopped. It is a local-development recovery tool, not a production incident-response process.

## Cross-platform developer experience

The documented Node.js, Sequelize CLI, and ordinary npm commands are intended to support Linux, macOS, and Windows PowerShell, but the current verification evidence is Linux-only. `npm run test:db` now uses a Node.js launcher instead of a POSIX inline environment assignment. Unix image-storage mode assertions remain meaningful on Unix-like systems; Windows uses ACLs rather than equivalent Unix mode bits, so those exact assertions are not evaluated there. These limitations should be addressed before claiming fully verified Windows or macOS support.

## Dependency audit snapshot

**Snapshot date: 2026-12-05.** The verified full `npm audit` result reports seven moderate affected package entries across **five distinct advisories**: one runtime advisory across two affected package entries and four development-tooling advisories. An affected package entry is a package instance reported by the audit; an advisory is the underlying vulnerability identifier, so the two counts are not interchangeable.

The runtime-only audit reports two affected package entries: `sequelize@6.37.8` and transitive `uuid@8.3.2`. Both relate to [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq), a UUID buffer-bounds issue in v3/v5/v6 APIs when a caller supplies a buffer. The application does not directly call those UUID APIs, but the runtime dependency remains a risk to reassess.

The development-tooling dependency chain reports four distinct advisories:

- [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) — Glob cancellation/path-traversal behavior.
- [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) — Glob absolute-ignore bypass.
- [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) — Minimatch glob amplification.
- [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) — `minimatch.escape()` literal handling.

These four advisories are reached through development tooling (`sequelize-cli`, `js-beautify`, `editorconfig`, `glob`, and `minimatch`) rather than the runtime set. They matter when tooling processes attacker-controlled filesystem patterns. The audit's automatic remediation proposed `sequelize@3.30.0` and `sequelize-cli@6.6.2`, which are not an appropriate compatible fix for this Sequelize 6 project. No compatible remediation was reported in this verified snapshot. Do not use forced audit fixes or downgrade Sequelize; reassess compatible remediation before production deployment.

## Local secret-scanning limits

Local automated scanning during development covered the recorded verification scope, but it is not shared repository tooling. Unreachable local Git objects can remain outside ordinary history review. A bounded local `git fsck --unreachable` review can investigate them with redacted handling, but no scan proves a repository is completely secret-free. Historical-object cleanup is not asserted.
