# Fresh database migration proposal — verified teammate-first chain

Original files are ordered by dependency. All copies are unchanged except migration 034, described below. Project11 normalized paths are used; source content must be checked against original `f820e8f`. The chain was applied successfully to the approved isolated disposable MySQL database. It is not the configured default migration chain. Do not run it against any existing database.

| Proposed name | Source commit | Original filename |
|---|---|---|
| `001-20261202000000-create-roles.js` | `f143575` | `20261202000000-create-roles.js` |
| `002-20261202000001-create-users.js` | `f143575` | `20261202000001-create-users.js` |
| `003-20261202000002-create-staff.js` | `f143575` | `20261202000002-create-staff.js` |
| `004-20261202000003-create-auth-sessions.js` | `f143575` | `20261202000003-create-auth-sessions.js` |
| `005-20261208073204-create-members.js` | `3697dc1` | `20261208073204-create-members.js` |
| `006-20261208073231-create-guests.js` | `3697dc1` | `20261208073231-create-guests.js` |
| `007-20261208073303-create-membership-plans.js` | `3697dc1` | `20261208073303-create-membership-plans.js` |
| `008-20261208073341-create-daily-passes.js` | `3697dc1` | `20261208073341-create-daily-passes.js` |
| `009-20261208073411-create-promotions.js` | `3697dc1` | `20261208073411-create-promotions.js` |
| `010-20261208073444-create-subscriptions.js` | `3697dc1` | `20261208073444-create-subscriptions.js` |
| `011-20261208073518-create-payments.js` | `3697dc1` | `20261208073518-create-payments.js` |
| `012-20261207111809-create-trainers.js` | `11aee30` | `20261207111809-create-trainers.js` |
| `013-20261207112419-create-gym-member-attendances.js` | `11aee30` | `20261207112419-create-gym-member-attendances.js` |
| `014-20261207112446-create-staff-work-attendance.js` | `11aee30` | `20261207112446-create-staff-work-attendance.js` |
| `015-20261207112509-create-gym-classes.js` | `11aee30` | `20261207112509-create-gym-classes.js` |
| `016-20261207112534-create-class-bookings.js` | `11aee30` | `20261207112534-create-class-bookings.js` |
| `017-20261207112615-create-class-attendance.js` | `11aee30` | `20261207112615-create-class-attendance.js` |
| `018-20261208000005-create-equipment.js` | `f143575` | `20261208000005-create-equipment.js` |
| `019-20261208000006-create-expense-categories.js` | `f143575` | `20261208000006-create-expense-categories.js` |
| `020-20261208000012-create-expenses.js` | `f143575` | `20261208000012-create-expenses.js` |
| `021-20261208000015-create-staff-reports.js` | `f143575` | `20261208000015-create-staff-reports.js` |
| `022-20261208000017-create-notifications.js` | `f143575` | `20261208000017-create-notifications.js` |
| `023-20261208000018-create-notification-recipients.js` | `f143575` | `20261208000018-create-notification-recipients.js` |
| `024-20261210043944-add-guest-attendance-unique-index.js` | `11aee30` | `20261210043944-add-guest-attendance-unique-index.js` |
| `025-20261209015005-create-pending-registration.js` | `3697dc1` | `20261209015005-create-pending-registration.js` |
| `026-20261209015056-add-extra-columns-to-existing-tables.js` | `3697dc1` | `20261209015056-add-extra-columns-to-existing-tables.js` |
| `027-20261209044811-add-history-and-announce-meta-to-membership-plans.js` | `3697dc1` | `20261209044811-add-history-and-announce-meta-to-membership-plans.js` |
| `028-20261209045244-add-history-and-announce-meta-to-daily-passes.js` | `3697dc1` | `20261209045244-add-history-and-announce-meta-to-daily-passes.js` |
| `029-20261209045421-add-snapshots-to-subscriptions.js` | `3697dc1` | `20261209045421-add-snapshots-to-subscriptions.js` |
| `030-20261209045636-add-announce-and-history-to-promotions.js` | `3697dc1` | `20261209045636-add-announce-and-history-to-promotions.js` |
| `031-20261209045746-add-snapshots-to-payments.js` | `3697dc1` | `20261209045746-add-snapshots-to-payments.js` |
| `032-20261209121605-rename-plan-benefits-to-description-in-promotions.js` | `3697dc1` | `20261209121605-rename-plan-benefits-to-description-in-promotions.js` |
| `033-20261209121914-change-description-to-json-in-promotions.js` | `3697dc1` | `20261209121914-change-description-to-json-in-promotions.js` |
| `034-20261209123806-recreate-promotions-table.js` | `3697dc1` | `20261209123806-recreate-promotions-table.js` |
| `035-20261210135600-add-applicable-to-promotions.js` | `3697dc1` | `20261210135600-add-applicable-to-promotions.js` |
| `036-20261213162913-update-members-for-ui.js` | `3697dc1` | `20261213162913-update-members-for-ui.js` |
| `037-20261213163004-update-subscriptions-for-ui.js` | `3697dc1` | `20261213163004-update-subscriptions-for-ui.js` |
| `038-20261213163141-update-payments-for-ui.js` | `3697dc1` | `20261213163141-update-payments-for-ui.js` |
| `039-20261213163932-drop-pending-registrations-table.js` | `3697dc1` | `20261213163932-drop-pending-registrations-table.js` |
| `040-20261213164346-drop-pending-registrations-underscore.js` | `3697dc1` | `20261213164346-drop-pending-registrations-underscore.js` |
| `041-20261214015409-add-subscription-code-to-subscriptions.js` | `3697dc1` | `20261214015409-add-subscription-code-to-subscriptions.js` |
| `042-20261214030000-add-pending-registration-data-to-payments.js` | `3697dc1` | `20261214030000-add-pending-registration-data-to-payments.js` |
| `043-20261214100000-remove-effective-dates-from-membership-plans.js` | `3697dc1` | `20261214100000-remove-effective-dates-from-membership-plans.js` |
| `044-20261214120000-remove-effective-dates-from-daily-passes.js` | `3697dc1` | `20261214120000-remove-effective-dates-from-daily-passes.js` |
| `045-20261214130000-match-guests-by-name-and-phone.js` | `3697dc1` | `20261214130000-match-guests-by-name-and-phone.js` |
| `046-20261214150000-add-partial-payment-status.js` | `3697dc1` | `20261214150000-add-partial-payment-status.js` |
| `047-20261215000000-add-guest-access-status.js` | `3697dc1` | `20261215000000-add-guest-access-status.js` |
| `048-20261215010000-reconcile-promotion-columns.js` | `3697dc1` | `20261215010000-reconcile-promotion-columns.js` |
| `049-20261216000000-create-membership-settings.js` | `3697dc1` | `20261216000000-create-membership-settings.js` |
| `050-20261218032123-drop-registration-fee-from-membership-plans.js` | `3697dc1` | `20261218032123-drop-registration-fee-from-membership-plans.js` |
| `051-20261218033110-add-switched-to-subscriptions-status.js` | `3697dc1` | `20261218033110-add-switched-to-subscriptions-status.js` |
| `052-20261220032446-drop-currency-from-plans-passes-payments.js` | `3697dc1` | `20261220032446-drop-currency-from-plans-passes-payments.js` |
| `053-20261220033006-add-credit-balance-to-members.js` | `3697dc1` | `20261220033006-add-credit-balance-to-members.js` |
| `054-20261220142041-drop-print-count-from-payments.js` | `3697dc1` | `20261220142041-drop-print-count-from-payments.js` |
| `055-20261221041158-add-created-by-audit-to-payments.js` | `3697dc1` | `20261221041158-add-created-by-audit-to-payments.js` |

## Necessary source adjustment and unresolved blockers

Migration 034 changes Baka’s recreated `promotions.promotion_id` from INTEGER UNSIGNED to BIGINT UNSIGNED. Baka’s initial promotions migration, subscription foreign key, and both current teammate models use BIGINT UNSIGNED; the original recreation changes the referenced key type underneath the existing foreign key. This one-line adjustment preserves the model and relationship types.

This proposal is the configured default migration path. Its first migration refuses to run when application tables are already present, preventing accidental use against an existing baseline database. The original promotion migration drops and recreates a referenced table with foreign-key checks disabled; this chain was verified in the approved isolated database. The daily-pass and report integrations return null currency when the teammate schema has no currency column, and reports map Baka’s payment fields to the existing API names. The preserved old baseline chain must not replace this fresh-schema proposal.
