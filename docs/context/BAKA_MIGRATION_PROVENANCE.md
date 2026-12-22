# Baka Phase 2 migration provenance (historical)

Source: Baka commit `3697dc1`. Baseline: `f143575`. This records prior baseline-first migration reconciliations, not the current executable path. The final teammate-first schema is consolidated under `src/database/migrations/`; the prior migration collections remain recoverable from Git checkpoint `c4b13eb`. The 55-migration chain was verified on the approved disposable database only; the consolidated chain remains unverified. Existing databases must remain untouched.

## `20261216000000-create-membership-settings.js`

Recovered unchanged from `3697dc1:src/database/migrations/20261216000000-create-membership-settings.js`. The baseline has no `membership_settings` table. It creates an InnoDB table with `id TINYINT UNSIGNED NOT NULL` primary key, `registration_fee DECIMAL(12,2) NOT NULL DEFAULT 30000.00`, a nonnegative fee check, and seeds ID 1. Its original `down` drops the table; rollback destroys settings and requires separate approval. The previous integration added an ID check and rollback guard; those additions are not present in the original migration and have been removed in accordance with the requested provenance rule.

## `20261222000001-reconcile-baka-members.js`

Derived from `3697dc1:src/database/migrations/20261213162913-update-members-for-ui.js`. The baseline already has the `members` table and a named unique constraint on `email` from `20261208000000-create-members.js`. Applying Baka's `changeColumn` for email with `unique: true` risks duplicating the existing uniqueness definition, so the original migration cannot be reused unchanged. The reconciliation retains its other forward changes:

| Object | Baka definition | Baseline definition | Reconciliation |
|---|---|---|---|
| `members.image` | nullable `TEXT('long')` | nullable `STRING(255)` | widen to Baka's type |
| `members.previous_names` | nullable `JSON` | absent | add unchanged |
| `members.previous_phones` | nullable `JSON` | absent | add unchanged |
| `members.updated_by` | nullable `STRING(50)` | absent | add unchanged |
| `members.email` unique | nullable `STRING(150)`, unique | nullable `STRING(150)`, named unique constraint | preserve baseline constraint; no change |

The reconciliation refuses automatic rollback because removing history or narrowing image data can destroy data. Baka's member service also accepts `expired` and `suspended`, while both Baka's member model and baseline schema define only `active`, `inactive`, and `blocked`; this is an unresolved source inconsistency, not a schema change.


## `20261220033006-add-credit-balance-to-members.js`

Recovered unchanged from the same path at `3697dc1`. The baseline has no `members.credit_balance`; Baka adds `DECIMAL(12,2) NOT NULL DEFAULT 0` if missing for lifecycle credit handling. The original `down` removes the column and would destroy credit data; it must not be run without separate approval. Its transaction wrapper cannot make MySQL DDL fully transactional.

## Other unchanged migrations recovered from `3697dc1`

| Original and recovered filename | Original definition | Baseline | Difference applied |
|---|---|---|---|
| `20261214015409-add-subscription-code-to-subscriptions.js` | `subscriptions.subscription_code STRING(30) NULL UNIQUE`, if absent | column absent | adds the original code column and uniqueness |
| `20261214030000-add-pending-registration-data-to-payments.js` | `payments.pending_registration_data JSON NULL`, if absent | column absent | adds the original registration snapshot column |
| `20261214150000-add-partial-payment-status.js` | `payments.status ENUM('pending','partial','paid','failed','refunded') NOT NULL DEFAULT 'pending'` | same enum without `partial` | adds `partial` while preserving existing values |

These original migrations are compatible with the baseline definitions and were recovered unchanged. Their `down` operations remove columns or narrow an enum and can destroy data; do not run them without a reviewed data-preserving rollback plan. Mocked tests do not establish MySQL behavior.

## `20261222000002-reconcile-baka-payment.js`

Derived from `3697dc1:src/database/migrations/20261213163141-update-payments-for-ui.js`. Its original migration is not directly reusable: the baseline already contains several of its snapshot and receipt fields, and its original status change would conflict with the separately recovered partial-status migration. The original also defines `reference_id STRING(100)` only when absent; the baseline already has nullable `STRING(120)`, which is preserved.

| Object | Original Baka definition | Baseline definition | Reconciliation |
|---|---|---|---|
| `payments.remaining_amount` | `DECIMAL(12,2) NOT NULL DEFAULT 0` | absent | add original definition |
| `payments.payment_proof_url` | nullable `TEXT('long')` | absent | add original definition |
| `payments.settled_from_payment_id` | nullable unsigned BIGINT, self-reference to `payments.payment_id`, update CASCADE, delete SET NULL | absent | add original definition and centralized associations |
| `payments.settled_from_receipt_no` | nullable `STRING(50)` | absent | add original definition |
| `payments.mobile_provider` | nullable `STRING(30)` | absent | add original definition |
| `payments.item_name_snapshot` | nullable `STRING(150)` when added; original model also declares 150 | nullable `STRING(120)` | widen to 150; Baka's conditional add alone would leave the narrower baseline column |
| `payments.payment_type` | `ENUM('membership','registration','daily','class') NOT NULL DEFAULT 'membership'` | same enum without `class`, no default | apply Baka's definition; no class workflow is enabled |
| `payments.status` | original UI migration used an enum without `partial`; later `20261214150000-add-partial-payment-status.js` adds it | enum without `partial` | handled by the unchanged later migration, not reverted here |
| `reference_id`, `promo_code_snapshot`, `base_amount_snapshot`, `discount_amount_snapshot`, `paid_amount_snapshot`, `receipt_printed`, `print_count` | conditional adds in original | present | retain baseline definitions |

The original `remaining_amount` default sets existing rows to zero on schema change; that is not evidence of their historical settlement status. Historical reconciliation needs separate review. The new migration refuses automatic rollback because removing fields or shrinking data can destroy payment history.
