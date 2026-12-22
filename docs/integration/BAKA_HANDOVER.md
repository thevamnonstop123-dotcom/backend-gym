# Baka integration handover

## Phase 4.1B: payment text limits and promotion integer limits

### Payment snapshots and references

- **Original behavior:** Payment `item_name_snapshot` was declared as 150 characters in the model and 120 in the consolidated migration; `reference_id` was declared as 100 in the model and 120 in the database. The payment creation service did not check either length. Registration and settlement append descriptive suffixes to snapshot names.
- **Confirmed problem:** A permitted 100-character membership-plan name generates a 115-character registration snapshot and a 128-character settlement snapshot. The previous 120-character database column cannot hold the latter. Sequelize 6.37.8 model validation did not enforce its declared string widths.
- **Changed files:** `src/database/migrations/016-create-payments.js`, `src/models/payment.model.js`, `src/services/payment.service.js`, `test/phase5-payment-fields.test.js`, `test/payment.model.test.js`, `test/payment-promotion-boundaries.test.js`, and `test/member-lifecycle-registration.test.js`.
- **Reason and new behavior:** The team lead approved a fresh-schema `VARCHAR(255)` snapshot as a deviation from the reference schema. The model and service now use 255 characters for snapshots and 120 for references. The service counts Unicode code points after existing normalization and rejects over-limit values with a 400 error; it does not truncate. Existing generated suffixes are retained.
- **Database/API/frontend implications:** The isolated test database was widened to `VARCHAR(255)` after separate approval; other databases have not been reconciled. Existing important databases require their own approved deployment plan. API clients must handle the 400 response for over-limit text. Existing clients need no new field. A supplied snapshot near 255 characters can exceed the limit when settlement adds its suffix; that settlement is rejected rather than shortened, and product handling of such descriptions remains unresolved. Daily-pass `pass_name` can likewise be supplied without a prior length bound and is now subject to the 255-character limit.
- **Verification:** Focused tests exercise Unicode boundaries, optional values, a maximum-length plan name, registration, and both settlement service paths using stubbed persistence. On the approved isolated MySQL 8.4.13 instance, actual `createPaymentRecord` calls using an external transaction stored 255-character snapshots and 120-character references; the service and database rejected 256 and 121 respectively. Representative Unicode registration and settlement descriptions of 115 and 128 characters round-tripped intact. Fixtures were rolled back and their absence confirmed. The independently committing registration and settlement services were not executed against the live database.

### Promotion limits

- **Original behavior:** The model declared `bonus_days` and `max_uses` unsigned, while the database uses signed `INT`. The create and update service paths required positive integers when supplied but did not cap them at the database maximum.
- **Confirmed problem:** Both paths accepted values above 2147483647 and passed them toward persistence, where the signed database columns cannot represent them.
- **Changed files:** `src/models/promotion.model.js`, `src/services/promotion.service.js`, and `test/payment-promotion-boundaries.test.js`.
- **Reason and new behavior:** The model reflects signed `INT`; create and update reject values above 2147483647 while retaining the existing positive lower bound, null and optional handling. No migration is required for promotion columns.
- **Database/API/frontend implications:** The physical schema is unchanged. Oversized values now receive a 400 validation error; clients should keep inputs in the supported range. No response fields changed.
- **Verification:** Focused service tests cover maximum and over-maximum values on create and update, optional fields, zero rejection, and model signedness with persistence stubbed. In a rolled-back isolated MySQL transaction, both columns accepted 2147483647 and rejected 2147483648; fixture absence was confirmed. The independently committing promotion services were not executed live.

Historical handover entries remain to be completed before final integration.

## Unresolved release acceptance item: settlement description lifecycle

**Status: unresolved; presentation redesign deferred.** Preserve the current stored suffix, payment search, response descriptions, receipt presentation, frontend classification and relationship semantics until the developers agree on a compatible change.

The original `VARCHAR(120)` database column could not hold a 128-character settlement description generated from an allowed 100-character plan name. The approved Phase 4.1B change widened it to `VARCHAR(255)`; it did not resolve settlement of an already-valid snapshot near 255 characters. Both settlement services append ` (Settlement)` to the selected source snapshot, so a resulting description above 255 characters now fails validation instead of being truncated. The original selected record is not changed by that append.

Repeated settlements against the same original each append one suffix to that original description. The exported `settlePartialPaymentService` can generate a partial settlement with a positive remaining balance; selecting that child for a subsequent direct-service settlement can append another suffix. A stubbed direct-service check produced `Plan (Settlement) (Settlement)`. The current HTTP payment controllers use `settleMemberBalanceService`, whose generated settlement rows have zero remaining amount; a suffix-accumulating chain through those HTTP routes was not established.

The suffix is observable beyond persistence:

- Payment list search matches the stored `item_name_snapshot`, so a search for `Settlement` can match suffix-bearing rows.
- Payment serialization and member settlement responses expose the stored description. Receipt detail returns the payment and linked settlements; history analytics maps the snapshot into `plan_name_snapshot`. The inspected financial-report row mapping does not expose the description. Receipt-print flag updates retain the serialized payment response.
- The locally available `Frontend-` payment receipt modal and category table classify settlements by the relationship, an `STL-` receipt prefix, or the literal suffix; payment mapping and printing also use the snapshot text. Frontend ownership, actual deployed version and end-to-end behavior were not verified.
- The `settled_from_payment_id` relationship identifies the selected source, but its foreign key uses `ON DELETE SET NULL`. Relationship-only classification cannot identify every historical row after its source is deleted. Text alone is also ambiguous because an ordinary description may contain the literal suffix.

**Alternative requiring developer agreement:** Preserve source descriptions in storage and derive settlement labeling for presentation and search, while defining an explicit policy for historical rows, missing relationships and descriptions that naturally contain the suffix. Agree on API, receipt, report and frontend behavior before implementation. Reserving suffix capacity at initial creation would reject currently valid descriptions and cannot bound arbitrary chains. No redesign is approved or implemented.

**Evidence and limitations:** The Phase 4.1B focused suite previously passed 25 tests with persistence stubbed. Isolated MySQL 8.4.13 metadata confirmed the approved width change, and an explicitly rolled-back transaction verified 255/256 snapshot characters, 120/121 reference characters, 115- and 128-character representative Unicode descriptions, and signed promotion integer boundaries; fixture absence and unchanged standard seeds were checked. The actual payment creation service participated in the external transaction, but independently committing registration, settlement and promotion services were not executed live. In Phase 4.1C, nine existing receipt, payment-controller and history tests passed and the repeated-suffix example was reproduced with stubbed persistence. Frontend rendering, real HTTP settlement chains, historical missing-parent data and full end-to-end workflows remain unverified.
