# Phase 5 schema reconciliation inventory (historical)

## Phase 4.2A approved collation policy

Fresh application schemas require database, all 24 table defaults, and ordinary character columns to use `utf8mb4` / `utf8mb4_general_ci`. The approved exceptions are `auth_sessions.token_hash` and `token_family` (`ascii` / `ascii_bin`); binary status checks remain unchanged. The canonical migrations now specify all table defaults. The guarded migration command checks the database default before starting the CLI, and the first migration repeats the check. This is an intentional collation deviation from the previous reference schema, in addition to the approved payment `VARCHAR(255)` deviation. After separate authorization, the isolated MySQL 8.4.13 database was rebuilt with this default: all 24 migrations and the system-role seeder succeeded. All 24 application tables and 90 ordinary character columns use the approved collation; both token columns remain ascii_bin. A normalized before/after comparison matched all 265 column definitions except approved collation changes, 100 index entries, 93 constraints, 91 key entries, 41 foreign-key referential entries, eight check clauses and standard seeds. The payment snapshot remains VARCHAR(255).

The first fresh-install attempt failed before migration execution because the guarded command forwarded `--env test` twice, causing Sequelize CLI not to resolve its configuration. The wrapper was corrected to forward the resolved environment once and focused tests cover explicit, inline, default and conflicting options. The resumed installation passed. Transactional uniqueness fixtures were rolled back and verified absent; case/accent comparisons and binary token comparisons behaved as specified. The application entry point and read-only HTTP checks passed, with database authentication verified separately.

MySQL comparison behavior differs from `utf8mb4_0900_ai_ci`, including trailing spaces and some Unicode characters. Existing databases require a verified backup, collision assessment and separately approved conversion plan; editing migrations does not convert them.

## Approved Phase 4.1B payment schema deviation

The team lead approved `payments.item_name_snapshot VARCHAR(255)` in the consolidated fresh-schema migration, replacing the reference schema's `VARCHAR(120)` to preserve generated registration and settlement descriptions. After separate approval, the isolated MySQL 8.4.13 database was altered from VARCHAR(120) to VARCHAR(255). Captured before/after metadata matched for all other columns, indexes, constraints, tables, and seed records; SHOW CREATE now explicitly lists the unchanged character set and collation. Transactional checks verified Unicode payment boundaries and signed promotion bounds, then rolled back all fixtures. Other databases were not altered. The earlier Phase 3.1 comparison below predates this approved change.

## Phase 3.1 guest attendance index correction

The consolidated class-attendance migration includes the guest-phone unique index from checkpoint `c4b13eb`, on `(attendance_date, class_id, guest_phone)`. On the approved isolated MySQL 8.4.13 database, all 24 migrations were rolled back and reapplied, the system-role seeder ran, and MySQL rejected duplicate guest attendance through the named index. Transactional test fixtures were rolled back; the consolidated schema and standard seeds remain. The live schema matched the saved reference for 24 tables, 265 column definitions excluding ordinal positions, 41 foreign-key semantics, eight checks, and index structures.

The saved reference snapshot's `members.email_2` index duplicates its `email` index structurally, so the consolidated schema retains only `email`. Two foreign keys and their support indexes have different names, and column order differs in promotions and subscriptions. A targeted source search found no dependency on the changed index names or positional SQL for those tables. External consumers were not checked.

This document records the superseded baseline-first reconciliation proposal at checkpoint `c4b13eb`; its migration paths and executable-chain descriptions are historical. The previous teammate-first 55-migration chain was verified only on the approved isolated disposable database. Phase 2 consolidates its final schema into 24 create-table migrations under `src/database/migrations/`. The consolidated chain has not been applied or tested, and no existing database may be modified.

The classifications below explain source provenance and earlier reconciliation decisions. Historical source files are recoverable from Git checkpoint `c4b13eb`; the source-migration directories are no longer in the working tree.

## Executable additions

| Migration | Classification |
|---|---|
| `20261209000000-reconcile-class-attendance.js` | New forward reconciliation |
| `20261210043944-add-guest-attendance-unique-index.js` | Original teammate migration reused unchanged |
| `20261210135600-add-applicable-to-promotions.js` | Original teammate migration reused unchanged |
| `20261214015409-add-subscription-code-to-subscriptions.js` | Original teammate migration reused unchanged |
| `20261214030000-add-pending-registration-data-to-payments.js` | Original teammate migration reused unchanged |
| `20261214130000-match-guests-by-name-and-phone.js` | Original teammate migration reused unchanged |
| `20261214150000-add-partial-payment-status.js` | Original teammate migration reused unchanged |
| `20261215000000-add-guest-access-status.js` | Original teammate migration reused unchanged |
| `20261216000000-create-membership-settings.js` | Original teammate migration reused unchanged |
| `20261220033006-add-credit-balance-to-members.js` | Original teammate migration reused unchanged |
| `20261221041158-add-created-by-audit-to-payments.js` | Original teammate migration reused unchanged |
| `20261222000001-reconcile-baka-members.js` | New forward reconciliation |
| `20261223000000-payment-currency-default.js` | New forward reconciliation |
| `20261223000001-reconcile-subscriptions.js` | New forward reconciliation |
| `20261223000003-reconcile-payment-fields.js` | New forward reconciliation |
| `20261223000004-reconcile-promotion-fields.js` | New forward reconciliation |

## Excluded source migrations

| Migration | Classification | Reason |
|---|---|---|
| `20261207111809-create-trainers.js` | duplicate table creation | Baseline already creates this table. |
| `20261207112419-create-gym-member-attendances.js` | duplicate table creation | Baseline already creates this table. |
| `20261207112446-create-staff-work-attendance.js` | duplicate table creation | Baseline already creates this table. |
| `20261207112509-create-gym-classes.js` | duplicate table creation | Baseline already creates this table. |
| `20261207112534-create-class-bookings.js` | duplicate table creation | Baseline already creates this table. |
| `20261207112615-create-class-attendance.js` | duplicate table creation | Baseline already creates this table. |
| `20261208073204-create-members.js` | duplicate table creation | Baseline already creates this table. |
| `20261208073231-create-guests.js` | duplicate table creation | Baseline already creates this table. |
| `20261208073303-create-membership-plans.js` | duplicate table creation | Baseline already creates this table. |
| `20261208073341-create-daily-passes.js` | duplicate table creation | Baseline already creates this table. |
| `20261208073411-create-promotions.js` | duplicate table creation | Baseline already creates this table. |
| `20261208073444-create-subscriptions.js` | duplicate table creation | Baseline already creates this table. |
| `20261208073518-create-payments.js` | duplicate table creation | Baseline already creates this table. |
| `20261209015005-create-pending-registration.js` | superseded | Transient table later dropped by source; current implementation uses payment JSON. |
| `20261209015056-add-extra-columns-to-existing-tables.js` | partially represented | Cross-module additive migration includes fields outside this reconciliation; required payment fields are extracted safely. |
| `20261209044811-add-history-and-announce-meta-to-membership-plans.js` | already represented | All four columns exist in baseline. |
| `20261209045244-add-history-and-announce-meta-to-daily-passes.js` | already represented | All four columns exist in baseline. |
| `20261209045421-add-snapshots-to-subscriptions.js` | already represented | All seven snapshot columns exist in baseline. |
| `20261209045636-add-announce-and-history-to-promotions.js` | already represented | All three columns exist in baseline. |
| `20261209045746-add-snapshots-to-payments.js` | already represented | All five snapshot columns exist in baseline. |
| `20261209121605-rename-plan-benefits-to-description-in-promotions.js` | incompatible | Baseline already contains both fields; original changes type. |
| `20261209121914-change-description-to-json-in-promotions.js` | already represented | Baseline description is JSON. |
| `20261209123806-recreate-promotions-table.js` | destructive | Recreates promotions; required nullable identifier fields are added separately. |
| `20261213162913-update-members-for-ui.js` | partially represented | Email uniqueness already exists; profile fields and widening are reconciled. |
| `20261213163004-update-subscriptions-for-ui.js` | partially represented | Several fields already exist; original narrows statuses, so fields and status union are reconciled. |
| `20261213163141-update-payments-for-ui.js` | partially represented | Many fields already exist and zero historical balances are unsupported; compatible fields are reconciled separately. |
| `20261213163932-drop-pending-registrations-table.js` | destructive | Drops a table; not permitted in the executable chain. |
| `20261213164346-drop-pending-registrations-underscore.js` | destructive | Drops a table; not permitted in the executable chain. |
| `20261214100000-remove-effective-dates-from-membership-plans.js` | destructive | Drops existing baseline dates. |
| `20261214120000-remove-effective-dates-from-daily-passes.js` | destructive | Drops existing baseline dates and constraint. |
| `20261215010000-reconcile-promotion-columns.js` | already represented | All three fields exist in baseline. |
| `20261218032123-drop-registration-fee-from-membership-plans.js` | destructive | Drops baseline fee and historical data. |
| `20261218033110-add-switched-to-subscriptions-status.js` | incompatible | Original enum replacement drops baseline statuses; additive union prepared. |
| `20261220032446-drop-currency-from-plans-passes-payments.js` | destructive | Drops currency columns needed by baseline reporting. |
| `20261220142041-drop-print-count-from-payments.js` | destructive | Drops existing count history. |
| `20261222000002-reconcile-baka-payment.js` | generated, unsafe | Earlier generated migration assigns zero historical balance; replaced in part without that assignment. |

## Forward reconciliation provenance and effects

- `20261209000000-reconcile-class-attendance.js`: Project11 `f820e8f:backend/src/database/migrations/20261207112615-create-class-attendance.js` defines nullable `guest_name STRING(120)` and `guest_phone STRING(30)`. Baseline has `guest_id`, a foreign key and a member/guest XOR check. The forward migration retains guest IDs, adds Project11 fields, and broadens the check to accept either original representation. Project11 original `20261210043944-add-guest-attendance-unique-index.js` is reused unchanged afterward. Cross-representation duplicates remain possible; constraint replacement involves nontransactional MySQL DDL.
- `20261222000001-reconcile-baka-members.js`: Baka `3697dc1:src/database/migrations/20261213162913-update-members-for-ui.js` widens `image` to LONGTEXT and adds JSON `previous_names`, JSON `previous_phones`, and `updated_by STRING(50)`. The source also modifies `email` with uniqueness; baseline already defines a named unique email constraint, so the source cannot safely be used unchanged. The reconciliation preserves the existing constraint.
- `20261223000000-payment-currency-default.js`: baseline payments require `currency STRING(10) NOT NULL`; Baka `20261220032446-drop-currency-from-plans-passes-payments.js` drops it, conflicting with baseline reports. The owner approved MMK as the default for new payments. The migration retains existing currency values; the model now supplies MMK for omitted currency. Existing report code still expects camel-case payment attributes and needs a separate compatibility resolution.
- `20261223000001-reconcile-subscriptions.js`: Baka `20261213163004-update-subscriptions-for-ui.js` and `20261218033110-add-switched-to-subscriptions-status.js` supply `stripe_customer_id`, `switched_to_subscription_id` self-reference, `last_paid_date`, `last_receipt_no`, `renewal_history` and status values. Baseline already has snapshots, dates, billing provider and some statuses; replacing the enum as in source would discard baseline statuses. The new enum is the union; source self-reference update CASCADE/delete SET NULL is retained.
- `20261223000003-reconcile-payment-fields.js`: Baka `20261209015056-add-extra-columns-to-existing-tables.js` defines nullable `stripe_invoice_id` and `stripe_payment_intent_id` STRING(120); `20261213163141-update-payments-for-ui.js` defines nullable LONGTEXT `payment_proof_url`, nullable self-referencing `settled_from_payment_id`, `settled_from_receipt_no STRING(50)`, `mobile_provider STRING(30)`, `item_name_snapshot STRING(150)`, and class payment type. Existing baseline snapshots, print count, and wider reference ID are retained. The remaining balance column is not added pending historical-data reconciliation.
- `20261223000004-reconcile-promotion-fields.js`: Baka `20261209123806-recreate-promotions-table.js` defines nullable STRING(100) `stripe_coupon_id` and `stripe_promo_code_id`; its original migration drops/recreates promotions, so only these missing columns are added. Fields alone do not enable Stripe.

## Existing data and blockers

- Baseline membership plans and daily passes require `currency` without a default, but Baka’s imported models and creation paths omit it. The MMK approval was specifically for payments; those inserts remain blocked until plan/pass currency handling is decided. No plan/pass default has been invented.
- Payment baseline has a transaction amount, optional subscription link and nullable price snapshots. There is no settlement-chain column and not every legacy record necessarily has an authoritative payable snapshot. The source default of zero for a newly added remaining balance cannot reliably distinguish settled from unknown. The remaining-balance column is intentionally not in the executable chain; payment workflows remain blocked until a defensible historical reconciliation exists.
- Baka guest identity migration replaces the baseline unique phone index with a unique `(full_name, phone)` index as requested. Its rollback can fail after different guests share a phone. The original guest-access migration backfills only newly added status/date columns from `last_visited_at`; verify its historical implications before use.
- Project11 guest phone uniqueness cannot deduplicate an existing guest-ID row against a new name/phone-only row without historical matching; no such data rewrite is proposed.
- The original promotion schema test and an earlier generated payment migration test now reference archived source paths; their scenarios are preserved but were not executed in this phase.
- MySQL DDL can implicitly commit. Adding columns, changing enums, dropping/recreating checks or unique indexes can fail partway. Forward migrations requiring destructive rollback refuse automatic rollback; original unchanged migrations retain their original rollback behavior and must not be rolled back without a reviewed plan.
- Baka `Subscription` model lists only its four original statuses while the reconciled database enum preserves the baseline union; Baka `Member` service permits statuses not present in its model or baseline enum. These are unresolved model/service compatibility differences. The baseline `payments.print_count` is retained but omitted from Baka’s model.
- Baka payment model and existing report services still disagree about camel-case payment attributes and report grouping. Adding currency to the model does not reconcile those query contracts. Baka code generation, payment settlement and renewal conflicts remain outside this schema-only phase.

## Disposable verification proposal

After explicit approval, provision a new empty, isolated loopback MySQL test database distinct from every development and production database. Verify its server identity, database name, connectivity and emptiness without relying on existing environment credentials or modifying existing targets. Back up any fixture-only state, run the baseline and reconciled migrations there, inspect columns, enum definitions, checks, foreign keys and indexes, run the guarded database suite plus representative transaction/rollback and guest-identity scenarios, and verify legacy unknown balances are never inferred. Retain the database for inspection on failure; remove only the approved disposable resources after review. No step is authorized against an existing development database.

## Full-tree source verification additions (historical)

The following inventory records original source paths and exclusion reasons from the earlier baseline-first strategy. The original files remain available in Git checkpoint `c4b13eb`; they are not part of the current executable migration directory. The consolidated migrations encode the approved final schema directly.

| Commit | Archived original migration | Exclusion reason |
|---|---|---|
| `3697dc1` | `20261208073032-create-trainers.js` | Duplicate baseline table creation. |
| `3697dc1` | `20261208073547-create-gym-classes.js` | Duplicate baseline table creation. |
| `3697dc1` | `20261208073613-create-class-bookings.js` | Duplicate baseline table creation. |
| `3697dc1` | `20261208073650-create-class-attendance.js` | Duplicate baseline table creation. |
| `3697dc1` | `20261208073722-create-gym-member-attendances.js` | Duplicate baseline table creation. |
| `3697dc1` | `20261208073758-create-staff-work-attendance.js` | Duplicate baseline table creation. |
| `3697dc1` | `20261208073827-create-equipment.js` | Duplicate baseline table creation. |
| `3697dc1` | `20261208073856-create-expense-categories.js` | Duplicate baseline table creation. |
| `3697dc1` | `20261208073930-create-expenses.js` | Duplicate baseline table creation. |
| `3697dc1` | `20261208074006-create-staff-reports.js` | Duplicate baseline table creation. |
| `3697dc1` | `20261208074037-create-notifications-and-recipients.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207111955-create-members.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112022-create-membership-plans.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112047-create-daily-passes.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112111-create-promotions.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112137-create-equipment.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112204-create-expense-categories.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112257-create-subscriptions.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112324-create-payments.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112349-create-expenses.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112640-create-staff-reports.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112703-create-notifications.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261207112726-create-notification-recipients.js` | Duplicate baseline table creation. |
| `f820e8f` | `20261208012900-add-announced-to-plans.js` | Columns already present in baseline. |
