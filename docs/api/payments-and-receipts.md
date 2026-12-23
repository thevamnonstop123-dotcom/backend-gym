# Payments, settlement and receipts API

This reference covers `/api/payments` and `/api/receipts`. The daily-pass checkout endpoint shares `/api/payments` and is summarized here and detailed with daily-pass plans/transactions in [Daily passes](daily-passes.md).

## Authentication and access

All routes require authentication.

| Route group | Roles |
|---|---|
| `GET /api/payments`, `GET /api/receipts/:identifier` | Admin, Receptionist, Accountant (`PAYMENT_READ`) |
| `POST /api/payments`, `/api/payments/daily-pass/checkout`, receipt print routes | Admin, Receptionist, Accountant (`PAYMENT_CREATE`) |
| `POST /api/payments/settle`, `POST /api/payments/:paymentId/settle` | `PAYMENT_CREATE` and `SUBSCRIPTION_CREATE` (Admin, Receptionist) |
| `POST /api/payments` workflow bodies | Additional `SUBSCRIPTION_CREATE` middleware when registration-like or switch-like |

Mounts are wrapped in the response sanitizer. Error bodies commonly use `{ message, error: <string> }`; settlement errors may include `remaining_amount`. Controllers strip creator audit fields (`created_by_user_id`, `created_by_name`, `created_by_role`) for non-Admin viewers.

## `GET /api/payments`

Query: `payment_type`, `status`, `q` (`all` disables the first two filters). Before listing, daily-pass guests are expired.

Returns `200 { data, payments, total }` (all three carry the same array). Payment serialization adds aliases such as `receipt_no`, `member_id`, `guest_id`, `guest_name`, `guest_phone`, `full_name`, `member_code`, `member_name`, `payer_name`, `payer_code`, `phone`, `member_phone`, `payer_phone`, `subscription_code`, `guest_status`, `guest_active_until`, `receipt_printed`. Creator audit fields are included only for Admin.

## `POST /api/payments`

The controller dispatches by body shape before generic payment creation:

1. **Registration-like** (`payment_type: 'registration'`, or body with `full_name`, `phone`, `plan_id`): requires `SUBSCRIPTION_CREATE` via the workflow middleware, calls member registration, and returns `201` `'Registration and payment saved successfully.'` with the registration result.
2. **Plan-switch-like** (`member_id` plus switch markers such as `new_plan_id`, `plan_change: true`, `plan_switch: true`, `switch_from_subscription_id`, `action: 'plan_change'` or `'plan_switch'`): requires `SUBSCRIPTION_CREATE`, calls member switch, and returns `201` `'Plan change payment saved successfully.'`.
3. **Daily pass** (`payment_type: 'daily'`): calls daily-pass checkout and returns `201` `'Daily pass checkout completed.'`.
4. **Generic membership/class payment**: `payment_type` `membership` or `class` (default `membership`), requires `amount` or `paid_amount_snapshot` (non-negative finite number) and `payment_method`; returns `201` `'Payment saved successfully.'` with `{ payment }`.

Other `payment_type` values return `400` `'payment_type must be membership, registration, daily, or class.'`. Missing amount or method returns `400`.

## `POST /api/payments/daily-pass/checkout`

Requires `PAYMENT_CREATE`. Delegates to daily-pass checkout and returns `201` `{ message, payment, guest, daily_pass_id }` with creator audit stripped for non-Admin. See [Daily passes](daily-passes.md) for checkout rules.

## Settlement

### `POST /api/payments/settle`

Body identifiers: `payment_id` and/or `receipt_no`; otherwise a numeric `member_id` routes to member settlement. Payment identifiers may be a numeric payment ID, `PAY-{id}` or a `receipt_no`.

- Missing payment record returns `404` `'Payment record not found.'`.
- Missing identifiers returns `400` `'Valid payment_id or receipt_no is required to settle balance.'`.
- Payment-identifier path returns `200` `{ message: 'Payment balance settled.', ...result, original_payment, settlement_payment, payment }`.
- Member-only path returns `200` `'Member balance settled.'` with the same shape.
- Over/zero/invalid settlement amount returns `400`; overpay errors include `remaining_amount`. Daily-pass payments are rejected from settlement.

### `POST /api/payments/:paymentId/settle`

Resolves the identifier (`payment_id`, `PAY-{id}` or `receipt_no`), requires the record (`404` otherwise), and calls member settlement for the payment's member.

Returns `200` `{ message: 'Partial payment settled.', ...result, original_payment, settlement_payment, payment }`.

### Settlement presentation limitation

Settlement appends ` (Settlement)` to the source `item_name_snapshot`, creates a new paid payment with `settled_from_payment_id` / `settled_from_receipt_no`, reduces the source remaining balance, and completes pending registration/renewal/switch when zero is reached. Snapshot columns are `VARCHAR(255)` and references `VARCHAR(120)` counted in Unicode code points. The suffix can still push an otherwise valid maximum-length snapshot over 255, which is rejected rather than truncated. Repeated direct-service settlement chains can accumulate multiple suffixes. Product presentation redesign remains unresolved.

## Receipts and print flags

| Method | Path | Permission | Result |
|---|---|---|---|
| `GET` | `/api/receipts/:identifier` | `PAYMENT_READ` | `200 { receipt, member, subscription, dailyPass, settledFromPayment, settlementPayments }` |
| `POST` | `/api/payments/print-receipt` | `PAYMENT_CREATE` | `200 { message: 'Receipt print recorded.', receipt, payment }` |
| `PATCH` | `/api/payments/:identifier/print-receipt` | `PAYMENT_CREATE` | same |
| `POST` | `/api/payments/:identifier/print-receipt` | `PAYMENT_CREATE` | same |
| `POST` | `/api/receipts/:identifier/print` | `PAYMENT_CREATE` | same |

- Receipt detail accepts numeric payment ID (with fallback to numeric `receipt_no`) or receipt number. Empty identifier returns `400`; missing record returns `404` `'Receipt record not found.'`.
- Print routes read the identifier from the path, or from `identifier`, `payment_id` or `receipt_no` in the body. Missing identifier returns `400`; missing record returns `404` `'Receipt / payment not found.'`. They set `receipt_printed = 1` and return the serialized payment as both `receipt` and `payment`.
- `settlementPayments` lists payments whose `settled_from_payment_id` equals the receipt's payment; `settledFromPayment` is the source payment when present.
