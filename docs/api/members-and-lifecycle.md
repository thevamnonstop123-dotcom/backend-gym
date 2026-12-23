# Members, registration, renewal and lifecycle API

This reference describes member records and the member lifecycle workflows mounted under `/api/members` and `/api/subscriptions/:subscriptionId/renew`. It reflects the working-tree implementation as of the 23 December 2026 documentation checkpoint. For subscriptions, payments and receipts see the linked area references.

## Authentication and access

All routes require a valid access token (`Authorization: Bearer <access-token>`). Missing authentication returns `401`; unauthorized roles return `403`.

| Workflow | Route | Required permission roles |
|---|---|---|
| List / read members | `GET /api/members`, `GET /api/members/:memberId` | Admin, Receptionist, Accountant (`MEMBER_READ` with Trainer filtered out) |
| Update profile / status | `PUT` or `PATCH /api/members/:memberId`, `PATCH /api/members/:memberId/status` | Admin, Receptionist (`MEMBER_UPDATE`) |
| Register | `POST /api/members/register` | Admin, Receptionist (`SUBSCRIPTION_CREATE`) |
| Renew | `POST /api/members/:memberId/renew`, `POST /api/subscriptions/:subscriptionId/renew` | Admin, Receptionist (`SUBSCRIPTION_CREATE`) |
| Switch preview | `GET /api/members/:memberId/switch-preview` | Admin, Receptionist, Accountant (`SUBSCRIPTION_READ`) |
| Switch plan | `POST /api/members/:memberId/switch-plan` | Admin, Receptionist (`SUBSCRIPTION_CREATE`) |
| Settle balance | `POST /api/members/:memberId/settle-balance` | Admin, Receptionist (`PAYMENT_CREATE` and `SUBSCRIPTION_CREATE`) |

The `/api/members` mounts are wrapped in the response sanitizer. Response envelopes are not uniform: list returns a top-level paginated object; detail returns `{ member }`; updates return `{ message, member }`; registration returns `{ message, member, subscription, payment }`. Safe validation errors from registration, profile update and status update use `{ message, error: { code, message } }`; other lifecycle controllers serialize `error` as a string (settlement also exposes `remaining_amount` when the service supplies it).

## Member records

### `GET /api/members`

Query parameters: `status`, `q`, `page`, `limit`.

- `page` defaults to `1`; `limit` defaults to `50` and is clamped to `1`–`200`.
- Returns `{ data, total, page, limit }`.
- Each row includes `member_id`, `member_code`, `full_name`, `phone`, `email`, `image`, `status`, `previous_names`, `previous_phones`, `credit_balance`, and `subscriptions: [{ subscription_id, end_date }]` when subscriptions exist.

### `GET /api/members/:memberId`

Returns `{ member }` with member details and `subscriptions` and `payments` ordered descending. Missing member returns `404` `'Member not found.'`.

### `PUT` / `PATCH /api/members/:memberId`

Updates `full_name`, `phone` (both non-empty when supplied), `email`, `image` or `profile_image_url`, `updated_by`, and `status`. Accepted statuses are only `active`, `inactive` and `blocked` (case-insensitive input is normalized). Name and phone changes are tracked in `previous_names` and `previous_phones`.

- `200`: `{ message: 'Member profile updated successfully.', member }`
- `400`: safe `VALIDATION_ERROR` envelope for unsupported/invalid status.
- `404`: member not found.

### `PATCH /api/members/:memberId/status`

Body: `{ status }` limited to `active`, `inactive` or `blocked`.

- `200`: `{ message: 'Member status updated successfully.', member }`
- `400`: safe `VALIDATION_ERROR` envelope.
- `404`: member not found.

## Registration

### `POST /api/members/register`

Required body: `full_name`, `phone`, `plan_id`. Optional: `email`, `image` / `profile_image_url`, `promo_code` or `promotion_id`, `paid_amount`, `payment_method` (default `cash`), `mobile_provider`, `reference_id`, `payment_proof_url`, `payment_status`, `billing_mode`, `billing_provider`.

Server behavior:

- The registration fee comes from membership settings; the plan must exist (`404` if missing) and be active (`400` otherwise).
- Promotion lookup rejects missing promotion (`404` by id, `400` by code), inactive or not-yet-effective promotion (`400`), and exhausted usage (`409`).
- An explicitly supplied `paid_amount` must be numeric and between `0` and the server-calculated net total; otherwise `400` `VALIDATION_ERROR`.
- Full payment checks duplicate existing member phone or email (`409` with guidance to use switch/renewal) and creates an active member, active subscription and paid registration payment in one transaction.
- Partial or zero payment stores only a `pending_registration_data` payment with status `partial` or `pending`; no member or subscription is created until settlement.

Response: `201` `{ message: 'Member registered successfully.', member, subscription, payment }`. Safe validation errors use `{ message, error: { code, message } }`.

## Renewal

### `POST /api/members/:memberId/renew`

Optional body: `subscription_id`, `plan_id`, promotion fields, payment fields, `start_date`. The member must exist (`404`). An existing open partial payment on the target subscription is rejected with `409` including the remaining balance and receipt number. A missing renewal plan returns `404`.

- The latest subscription for the member (or the specified subscription) is updated **in place** when payment completes: its `start_date`/`end_date` advance from the prior `end_date + 1 day` using inclusive `durationMonths * 30 + bonusDays`, and a `renewal_history` entry is prepended.
- Partial or zero payment updates the receipt marker and defers the period/history update until settlement.
- Returns `200` `{ message: 'Member subscription renewed successfully.', member, previous_subscription, subscription, payment, credit, credit_balance }`.

`POST /api/subscriptions/:subscriptionId/renew` resolves the subscription's `member_id` and delegates to the same handler; unknown subscription returns `404` `{ message: 'Subscription not found.' }`.

Limitation: in-place renewal retains the previous period in `renewal_history` instead of creating a new subscription record, which conflicts with the documented SUB-05 new-record policy and remains for developer reconciliation.

## Plan switching

### `GET /api/members/:memberId/switch-preview`

Query and body are merged. Requires `new_plan_id` or `plan_id`; optional promotion fields and `start_date`.

Returns `200` `{ message: 'Plan switch credit preview calculated.', pricing, credit, raw_payable_after_credit, payable_after_credit }`. Credit is calculated from the member's active (or fallback cancel/cancelled) subscription when elapsed days are at most half the total period; earned credit is `round(oldPaid / 3)`. Existing member credit is applied, and the payable amount is rounded up to the nearest 100.

### `POST /api/members/:memberId/switch-plan`

Same inputs plus payment fields. On full payment, creates a new active subscription and marks the prior subscription `switched` with `switched_to_subscription_id`. Partial or zero payment stores `pending_registration_data` with `mode: 'plan_switch'`. Updates the member's credit balance and increments promotion usage when applied.

- `200`: `{ message: 'Member plan switched successfully.', member, previous_subscription, subscription, payment, credit, credit_balance }`
- Partial and zero-payment switch flows are intentionally deferred to settlement.

## Settlement

### `POST /api/members/:memberId/settle-balance`

Body may include `payment_id` (otherwise the member's latest partial payment is used), `settle_amount` (defaults to the remaining balance), and payment fields (`payment_method`, `mobile_provider`, `reference_id`, `payment_proof_url`).

- `settle_amount` must be greater than `0` and not exceed the remaining balance; otherwise `400` with `remaining_amount`.
- No partial/pending payment for the member returns `404`; no remaining balance returns `400`.
- A fully paid registration/renewal completes the pending member/subscription creation, and renewal appends one `renewal_history` entry. Plan-switch settlement marks the old subscription `switched`.
- A separate paid settlement payment is created with `settled_from_payment_id` and `(Settlement)` appended to the source description.
- Returns `200` `{ message: 'Member partial balance settled successfully.', member, subscription, original_payment, settlement_payment, paid_total_so_far, remaining_amount, credit_balance }`.

Related payment-level settlement endpoints are documented in [Payments and receipts](payments-and-receipts.md).

Limitations: the `(Settlement)` suffix can exceed the 255-character snapshot limit for otherwise valid maximum-length descriptions and fails validation instead of truncating; description/suffix presentation redesign is unresolved. The direct subscription `change-plan` endpoint requires full payment when a balance is due, while member switch and settlement paths allow partial installments.

## Error and validation notes

- Service validation errors are marked safe only where the safe-error utility marks them. Unrecognized errors reach the centralized handler as generic `500` responses.
- Unsupported member statuses such as `expired` and `suspended` are rejected; subscription dates represent expiry separately.
- Transactions use row locks for the member, selected plan, promotion, subscription and payment. No live MySQL verification of these workflows was repeated for this documentation checkpoint.
