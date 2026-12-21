# Business rules

Official source: O Technique Myanmar assignment §3.1–3.2, pp. 19–25 and module specifications pp. 7–18; the personal-information PDF is retained separately and is not committed. Rule IDs below preserve assignment identifiers. These are target requirements; implementation evidence belongs in tests and [Project state](PROJECT_STATE.md). Pending choices are not authorization to implement an assumption.

## Access control

Only Admin, Receptionist, Trainer and Accountant may log in. Members are business records, not login users. Enforce permissions on the server and reflect them in the UI. The following is the assignment's minimum matrix, not an assertion of current routes.

| Resource | Admin | Receptionist | Trainer | Accountant |
|---|---|---|---|---|
| Dashboard | F | L | L | L |
| Members | F | F | L | R |
| Membership plans | F | R | — | R |
| Subscriptions | F | W | — | R |
| Payments | F | CR | — | W |
| Attendance | F | W | L | — |
| Staff | F | — | — | — |
| Trainers | F | R | L | — |
| Classes / bookings | F | L | L | — |
| Equipment | F | R | R | — |
| Promotions | F | R | — | R |
| Notifications | F | L | L | L |
| Expenses | F | — | — | F |
| Users / roles / settings | F | — | — | — |
| Reports | R | — | — | R |

F = full CRUD or deactivate; W = create/read/update (no delete); CR = create/read only; R = read only; L = limited; — = forbidden (403). Full access does not bypass integrity constraints.

Limited access: Receptionist dashboard shows member/subscription/attendance summaries; Trainer sees own class data; Accountant sees income/expense summaries. Trainer member access is restricted to names/contact of members booked into own classes. Trainer attendance applies only to assigned classes if permitted; trainer profile is self-only. Receptionist may create/cancel bookings but not edit schedules; Trainer views own classes/bookings. All roles see only relevant notifications. Receptionist cannot manage Admin accounts or sensitive settings; Trainer cannot manage finance/system users; Accountant cannot manage roles or unrelated member settings.

### Roles and enforcement

A staff position describes employment; a system role determines API access. The assignment suggests users belong to roles and staff may optionally link one-to-one to a user. The server must enforce the matrix: missing authentication returns 401; authenticated users without permission receive 403. Role-level permission does not replace record-level Limited checks. Current authentication reloads the database-backed role, account and Staff eligibility, auth version and session; there is no implicit Admin bypass. Permission constants exist for the integrated modules, but the presence of a constant does not prove a route or Limited rule is implemented.

## Subscription (p. 22)

| ID | Rule | Acceptance check |
|---|---|---|
| SUB-01 | Existing member required. | Unknown member rejected. |
| SUB-02 | Existing active plan required. | Unknown/inactive plan rejected. |
| SUB-03 | Persisted statuses are Active, Inactive, Cancel and Switched. Membership access requires Active status, today within the inclusive start/end dates (Asia/Yangon), and applicable payment requirements. | Future-start and past-end subscriptions do not grant access, regardless of persisted status. Pending-payment condition must be decided. |
| SUB-04 | Inactive, Cancel and Switched subscriptions are excluded from active counts and ordinary access; Active status alone does not override the inclusive date or payment checks. | Dashboard and check-in use the same eligibility rule. |
| SUB-05 | Renewal updates the selected existing subscription record in place; it does not create a new record. | The renewed subscription retains its ID; other records remain intact. |
| SUB-06 | Enforce selected overlap policy: A = at most one Active subscription per member; B = new subscription starts after current end date. Pending registrations are not persisted subscription statuses. | Reject overlaps according to approved choice; document choice. |

## Payment (p. 23)

| ID | Rule | Acceptance check |
|---|---|---|
| PAY-01 | Every required subscription payment references an existing subscription. | Unknown subscription rejected. |
| PAY-02 | Accept both full and partial payment. | Two installments can settle a balance. |
| PAY-03 | Remaining balance = final discounted subscription price minus sum of payments. | 50,000 less 20,000 leaves 30,000. |
| PAY-04 | Payment amount strictly positive. | Zero/negative → 400. |
| PAY-05 | Zero paid = Unpaid; partial = Partial; fully settled = Paid. Reject overpayment and negative balance. | Attempt above remaining balance rejected. |
| PAY-06 | Prevent duplicate or accidental double submission. | Repeated submission creates only one record. |

Distinguish subscription settlement status from individual payment transaction status. Existing registration/daily-pass payment extensions require team reconciliation with PAY-01; do not remove them or assume policy from schema.

## Attendance (p. 23)

| ID | Rule | Acceptance check |
|---|---|---|
| ATT-01 | Active member with active subscription covering today may check in. | Eligible member admitted. |
| ATT-02 | Reject expired, inactive or no-subscription access; exception only by authorized role with recorded reason. | Reject ordinary expired check-in; authorized recorded exception succeeds. |
| ATT-03 | No second check-in while previous visit is open. | Second attempt rejected. |
| ATT-04 | Checkout must reference existing check-in and occur later. | Checkout without check-in rejected. |

## Class booking (p. 24)

| ID | Rule | Acceptance check |
|---|---|---|
| BKG-01 | Book only available, not-ended, non-cancelled classes. | Past class rejected. |
| BKG-02 | Never exceed capacity. | Third booking rejected for capacity two. |
| BKG-03 | At most one active booking per member per session. | Duplicate rejected. |
| BKG-04 | Cancel by changing status to Cancelled and releasing seat. | Remaining seats increases by one. |
| BKG-05 | Define and document cancellation cutoff. Two hours before class is an example, not a selected policy. | Late cancellation rejected according to chosen rule. |

## Promotions (p. 24)

| ID | Rule | Acceptance check |
|---|---|---|
| PRM-01 | Only active promotions within validity dates may apply. | Expired promotion rejected. |
| PRM-02 | Percentage 1–100; fixed amount > 0. | Percentage 150 rejected. |
| PRM-03 | Final price never negative. Choose rejection or zero-floor for fixed discount above plan price. | Negative final price impossible. |

Preserve applied discount on subscription history; do not recompute past transactions from updated plan/promotion prices.

### Billing snapshots and locking contract

Subscription and Payment creation services own their original snapshot fields. Store selected plan, promotion and payable values in the same managed transaction as the business record. Use canonical two-decimal strings, not JavaScript `Number`, for billing arithmetic.

Before subscription creation, lock the selected plan and any promotion with `FOR UPDATE`, revalidate their active/effective state, calculate the benefit and write all subscription snapshots. Before payment creation, lock its subscription or daily pass and any redeemed promotion, revalidate status and usage limits, and write all payment snapshots. Pass the same transaction to every read and write; commit after all snapshots and references are persisted, and roll back on error.

Until subscription creation reliably writes snapshots, a referenced plan's price, registration fee, duration and currency must not be changed. Existing unknown snapshots remain NULL; analytics must identify missing historical data rather than treating it as zero or reconstructing it from current prices. Consolidated original migrations affect fresh databases only; existing databases need an approved additive reconciliation migration or controlled schema comparison, never manual `SequelizeMeta` edits or a reset.

### Approved integration policies

For new business transactions the approved currency is MMK; retain historical currencies and do not combine different currencies in one total. A newly paid transaction requires a valid `paid_at`; do not infer historical paid timestamps from creation dates. Paid records without `paid_at` are reconciliation exceptions. Use Asia/Yangon business dates without changing the database timezone. Subscription day durations use inclusive calendar dates; a 30-day period beginning January 1 ends January 30. A pending registration creates no member or subscription until final settlement; the resulting subscription uses the four persisted statuses, while its saved dates and applicable payment requirements determine access eligibility. Calendar-month durations must remain distinct from day durations.

These policies are approved; implementation and database verification remain in progress.

### Approved global registration fee

The team lead approved Baka's singleton global registration fee: Admins can read and update it, Receptionists can read it, and registration snapshots the fee in the transaction (including pending registration data for partial payments). The submitted behavior uses zero registration fee on renewals and plan changes and seeds a default of 30,000. The submitted `GET` and `PUT /api/membership-settings` API accepts `registration_fee` as a non-negative decimal with at most two fractional digits; the incoming document gives `{ "registration_fee": 30000 }` as an example response. Preserve the legacy per-plan fee column and historical snapshots; new registrations use the global setting. Integration behavior is not yet verified against MySQL.

## Expenses and reporting (pp. 24–25)

| ID | Rule | Acceptance check |
|---|---|---|
| EXP-01 | Expense amount > 0. | Zero/negative → 400. |
| EXP-02 | Valid expense category and date required. | Unknown category rejected. |
| EXP-03 | Income = actual payments in selected period; expenses = recorded expenses in period; net profit = income − expenses. | Reconcile with manually calculated totals. |
| EXP-04 | Count each payment once; never add subscription price as income. | Price 50,000 with 20,000 received gives income 20,000, not 70,000. |

Dashboard monthly income also follows the payment-only principle even if bonus expense features are omitted.

## Other module invariants (pp. 8–18)

- Member with history: deactivate rather than hard delete. Active list excludes inactive members.
- Plans: price/duration positive; used plans cannot be hard deleted.
- Staff: inactive staff cannot log in; permission changes take effect immediately.
- Trainer: inactive trainer cannot be assigned to class.
- Equipment: quantity nonnegative; condition must be valid.
- Notifications: payment/booking events create relevant notifications; expiration reminders and read state are supported.

## Pending team policy decisions

| Decision | Owner to confirm | Status |
|---|---|---|
| SUB-03 payment condition for Pending/Active | Subscription + Payment owners | Unknown |
| SUB-06 overlap A or B | Subscription owner | Unknown |
| ATT-02 exception role and recording mechanism | Attendance owner | Unknown |
| BKG-05 cancellation cutoff | Booking owner | Unknown |
| PRM-03 reject vs zero-floor | Promotion + Subscription owners | Unknown |
| Reminder boundary | Notification/report owners | Unknown |

Unknown means no approved choice was available when drafting, not that none exists. Check existing team decisions before asking or changing code. See [Project state](PROJECT_STATE.md).
