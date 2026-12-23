# Phase 4 infrastructure reconciliation

This records infrastructure-only changes over Baka `3697dc1` and Project11 `f820e8f`. The application has not been started and no database or migration has been accessed. Imported migrations remain unreconciled and must not be executed. This is not a release-ready integration.

## Mounted routes

Existing mounts remain. The added teammate mounts are `/api/members` (lifecycle before member lookup), `/api/payments`, `/api/subscriptions`, `/api/daily-passes`, `/api/receipts`, `/api/gym-attendance`, `/api/staff-attendance`, `/api/class-schedules`, `/api/class-bookings`, and `/api/class-attendance`. `/api/plans` remains an alias of `/api/membership-plans`; `/api/membership-settings`, `/api/daily-pass-plans`, `/api/promotions`, and `/api/history-analytics` remain mounted. The unfinished Stripe sync and Stripe router are not mounted.

## Authorization and restrictions

All Baka member, lifecycle, transaction, promotion, subscription, payment and receipt routers require the existing authentication middleware and route-level role authorization. Payment registration and plan-switch aliases additionally require subscription-create permission. Payment settlement aliases and member balance settlement require both payment-create and subscription-create permissions because they can complete registration or switch workflows. This temporarily excludes Accountant settlement; narrower record-level policy is unresolved.

The existing matrix governs class bookings and class attendance. Trainer member-list and gym-attendance access is denied because those routes do not implement the required record-level scope. Trainer class-schedule reads are also denied pending own-class enforcement. Project11 staff-attendance is limited to Admin pending a confirmed policy for non-Admin staff records. Gym attendance is limited to Admin and Receptionist. Receptionist booking cancellation is allowed to match the documented matrix. The membership-settings read/update permissions recovered from the prior integration remain Admin/Receptionist read and Admin update; see the earlier team-lead approval recorded in `89c0f98`.

## Registry and source modifications

The registry has one factory per entity, retaining Baka's member, guest, membership plan, settings, daily pass, promotion, subscription and payment models and Project11's trainer, gym/class/attendance and booking models. It uses Baka's snake-case model keys for associations and Project11's camel-case keys on Project11 models. Payment settlement self-associations use `settled_from_payment_id`; class attendance's existing guest relation maps to baseline `guest_id`. This does not resolve the mismatch with Project11's `guest_name` and `guest_phone` fields.

Original Baka files modified:

- `src/routes/member.routes.js`: authentication and role guards; limited Trainer read withheld.
- `src/routes/memberLifecycle.routes.js`: authentication, role guards and dual permission on settlement.
- `src/routes/dailyPass.routes.js`: authentication and operation-level guards.
- `src/routes/promotion.routes.js`: authentication and operation-level guards.
- `src/routes/subscription.routes.js`: authentication, operation-level guards and sanitized failure handling; unfinished Stripe sync not mounted.
- `src/routes/payment.routes.js`: replace optional authentication with required authentication, operation guards, registration/switch workflow authorization and dual settlement authorization.
- `src/routes/receipt.routes.js`: authentication and operation-level guards.

Original Project11 files modified:

- `src/routes/class-schedule.routes.js`: deny Trainer reads until own-class scope exists.
- `src/services/gym-attendance.service.js`: map subscription predicates and member response projections to the canonical Baka attribute names while keeping response aliases.
- `src/services/class-attendance.service.js` and `src/services/class-booking.service.js`: map member response projections to canonical Baka attributes while retaining camel-case response aliases.

Shared `src/app.js`, `src/models/index.js`, RBAC permissions and their tests were changed for integration. A response middleware sanitizes unexpected 5xx messages from imported Baka controllers while preserving their response envelope. No package dependencies changed.

## Remaining blockers

- Imported models and source migrations differ from the baseline and from each other. Duplicate table creation and incompatible destructive migrations remain for the database phase. `class_attendance.guest_phone` versus baseline `guest_id` is one example.
- Baka's `Payment` model lacks baseline `currency` and camel-case attributes used by existing report services. Preserving both Baka payment creation and the existing report contract requires further mapping and a coordinated currency/schema decision; reports have not been verified with these imported models.
- Baka's controllers and services still contain financial and lifecycle issues documented in Project state. Infrastructure tests do not validate transaction correctness or authorize production use.
- Imported original migrations, including duplicates and generated reconciliation files from a previous attempt, are still present. The earlier migration provenance document describes that attempt and is not a complete inventory of the imported originals.
- Original 100 KiB JSON limit remains; Baka's 10 MiB source limit may affect image payloads.
