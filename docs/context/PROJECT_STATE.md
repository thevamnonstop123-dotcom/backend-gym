# Project state

Snapshot: 15 December 2026. Verified committed baseline: `c39b96c2c18fd1d7dfe85514d33a53903f894878` (PR #8). The previous integration review reported those branch references matched after fetch; this is historical rather than a current remote-state check. This snapshot must be refreshed after subsequent integrations; it does not establish the current working tree state.

## Reading this context

Start here, then read [PRD](PRD.md) for scope, [Business rules](BUSINESS_RULES.md) for intended behavior, [Modules](MODULES.md) for ownership/dependencies and [Architecture](ARCHITECTURE.md) for technical constraints. Consult actual source/tests and original assignment when implementing. A passing test or existing model is not proof of all requirements being met. If code and approved requirements disagree, report the discrepancy; do not silently rewrite either.

## Delivery status

| Area | Current evidence |
|---|---|
| Auth/RBAC and Staff Management | Thomas reports assigned backend work complete; integrated and covered by regression tests. Full frontend acceptance not established. |
| Membership Plans, Daily Pass Plans, Promotions, History & Analytics | Baka's backend integrated in PR #7; existing behavior preserved with integration fixes. Cross-module promotion use and overall assignment acceptance still require verification. |
| Equipment, Expense Categories, Expenses, Reporting | Linlin's backend integrated in PR #8; 17 endpoints covered by HTTP tests for anonymous access and four roles. Live transaction checks passed. |
| Payment | Incomplete; wait for owner submission before resolving financial reporting policy. |
| Remaining modules / frontend | Not confirmed complete; inspect owner submissions. Do not mark schema-only modules complete. |

A developer submission was expected December 17, 2026 according to the prior team plan; its current status is unknown. Assignment deadline December 31, 2026. Prioritize six Must Have modules, not further optional infrastructure work.

## Verification record

| Check | Last reported result before PR #8 merge |
|---|---|
| `npm test` | 236 passed |
| `npm run test:db` | 47 passed; disposable test database returned empty |
| Live MySQL | Category lock wait and forced equipment/expense reload rollback passed |
| API | 17 incoming endpoints checked; baseline route tests passed |
| Security / Git | Staged Gitleaks, pre-commit and diff checks passed |
| GitHub CI | PR #8 showed zero checks; evidence is local testing |
| Frontend | Actual frontend not tested |

Counts are historical evidence for the tested integration result, not a fresh run after this documentation change. Total: 283 tests. No new dependencies or schema changes were introduced by PR #8.

## Deferred findings — do not fix before final integration unless explicitly approved

| ID | Status / next action |
|---|---|
| EQ-003 | Mixed currencies can be summed in new reports. Confirm supported currency policy with Payment and Reports owners after Payment completion. |
| EQ-006 | Paid records with null `paid_at` are handled differently across reports. Confirm payment-date policy after Payment completion. |
| EQ-004 / EQ-005 | Silent rounding mitigated; numeric wire contract cannot represent all DB values. Existing sanitized errors for oversized values were used for the integration; frontend acceptance is not established; coordinate any expanded representation. |
| DOC/ownership | `src/routes/router.jsx` contains an apparently misplaced frontend import; retain until Linlin confirms ownership. |
| E2E | Test actual frontend/backend workflows and all four roles after remaining submissions. |

EQ-001/002 sample isolation and rollback safety verified in tested scenarios; EQ-007/008 locking and write/reload atomicity verified in targeted live MySQL tests. Sample-target checks cannot establish disposability or rule out a tunnel; concurrent sample insertion and live sample rollback-on-failure are not fully verified. No need to expand optional tooling now.

## Next steps

1. Reconcile this documentation with existing tracked docs and approved team decisions; preserve unique content and required submission artifacts.
2. Incrementally review incoming full-stack module submissions, resolve conflicts and critical defects, test and merge; keep contracts stable.
3. Once all developers submit, review cross-module business rules and deferred reporting issues, run full regression and end-to-end tests, and verify assignment acceptance.
4. Complete the submission artifacts listed in PRD, including API documentation, ERD, SQL, test evidence and slides; prepare each developer for individual viva.

## Maintenance policy

Record new approved business choices in BUSINESS_RULES.md, scope changes in PRD.md, interface/ownership changes in MODULES.md, technical design changes in ARCHITECTURE.md, and progress/verification here. Link instead of duplicating. Mark unknown requirements explicitly. Preserve Git history and never delete documents until their unique content and assignment obligations have been checked.

## Operational limitations and historical audit

Expired and revoked session records are retained for replay detection and audit; retention and cleanup policy remain undefined. In-memory rate limits reset on restart and share limits among users behind one IP. API CSP does not protect the frontend document; frontend CSP and XSS need separate review. Existing private image files and directories are not automatically re-permissioned; check ownership and platform ACLs. Local image storage needs protected backups coordinated with the database, and uncertain commits can leave orphan files. Production grants, network/TLS controls and backup recovery are not proven by local tests. The global session-revocation CLI is local-development-only and cannot prove other writers stopped.

The Node/CLI workflows are intended for Linux, macOS and Windows PowerShell, but the recorded execution evidence is Linux only. Unix permission assertions do not establish equivalent Windows ACL behavior. Secret scans do not guarantee all secrets are found or cover unreachable Git objects.

The 5 December 2026 dependency audit was historical: seven moderate affected package entries across five advisories. The runtime Sequelize/UUID chain had GHSA-w5hq-g745-h8pq; four development-tool advisories were GHSA-3g3m-2fjr-6pw4, GHSA-c6wh-w8c3-cv3g, GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4. The proposed forced downgrade was unsuitable for this Sequelize 6 project; reassess compatible remediation rather than forcing it. The 5 December SEC-012.3 snapshot reported 176 application tests, 36 database tests and 10 secret-scanning checks; SEC-012.4 reported 176 and 36 tests without a fresh scan. These are not current results.

The assignment PDF is held separately because it contains personal information. Exact Burmese wording that could not be reliably extracted needs a human language review.

## Phase 2 integration in progress

The integration owner directed preservation of Baka's endpoint-specific activation behavior. Prior proposals on overlap and excess fixed discounts are deferred. Baka's in-place renewal conflicts with SUB-05; resolve this requirement discrepancy separately. Baka's direct plan change accepts a client-provided base amount, a financial-integrity issue requiring reconciliation before that workflow is enabled. The recovered membership-settings and member profile routes and `/api/plans` alias are mounted with authentication and RBAC. Migration origins and differences are recorded in [Baka migration provenance](BAKA_MIGRATION_PROVENANCE.md). Their forward migrations have not been applied and require verification against an explicitly approved isolated disposable database. Registration does not yet use the membership setting. Member lifecycle, payment, subscription, receipt, and daily-pass transaction routes remain incomplete. Baka’s default member list includes inactive members, while the restored rules say the active list excludes them; this discrepancy is deferred. Daily-pass check-in in the source updates a plan as if it were a purchased pass and conflicts with the restored schema. Original requests allowed 10 MiB JSON; the restored 100 KiB security limit remains in force and can affect image uploads.


## Phase 4 infrastructure reconciliation

See [Phase 4 infrastructure](PHASE4_INFRASTRUCTURE.md) for mounted routes, restricted permissions, exact teammate-file modifications and unresolved model/schema conflicts. No database or migration was accessed. The working tree is not ready to run or deploy.


## Phase 5 schema reconciliation in progress

The executable chain excludes duplicate and destructive imported migrations, which remain preserved outside it. See [schema reconciliation inventory](PHASE5_SCHEMA_RECONCILIATION.md) for classifications and provenance. The owner approved MMK as the default for new payments and Baka’s name-plus-phone guest identity rule. Historical remaining balances cannot be inferred reliably; plan/pass currency requirements and report attribute compatibility also remain unresolved. No baseline database was modified.

## Teammate-first fresh-schema proposal

The owner superseded the baseline-first schema strategy and payment MMK default. The [fresh migration proposal](../../src/database/fresh-migration-proposal/SOURCE-MANIFEST.md) prioritizes Baka and Project11 source definitions and is now the default Sequelize migration path. The original class-attendance schema uses guest name and phone rather than the baseline guest ID association. Existing report/payment schema differences and migration compatibility remain unresolved. No existing database may be modified.

## Successful disposable verification

As of 22 December 2026, all 55/55 teammate-first migrations were applied successfully to the approved isolated disposable database `otm_gym_integration_test` on a private socket-only MySQL instance using a database-scoped user. Targeted module, report and HTTP smoke checks passed. Daily-pass and report queries were reconciled with Baka’s currency-free schema; unavailable currency is returned as null. This verification did not modify an existing development or baseline database. The full test suite remains failing, and historical payment conversion remains outside scope.
