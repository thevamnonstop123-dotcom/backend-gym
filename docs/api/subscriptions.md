# Subscriptions API

This reference covers the subscription routes mounted at `/api/subscriptions` plus the renewal alias at `POST /api/subscriptions/:subscriptionId/renew`. Member lifecycle renewal details are in [Members and lifecycle](members-and-lifecycle.md).

## Authentication and access

All routes require authentication.

| Route | Roles |
|---|---|
| `GET /api/subscriptions`, `GET /api/subscriptions/:subscriptionId` | Admin, Receptionist, Accountant (`SUBSCRIPTION_READ`) |
| `PATCH /api/subscriptions/:subscriptionId/status` | Admin, Receptionist (`SUBSCRIPTION_UPDATE`) |
| `POST /api/subscriptions/:subscriptionId/renew`, `POST /api/subscriptions/:subscriptionId/change-plan` | Admin, Receptionist (`SUBSCRIPTION_CREATE`) |

The mounts are wrapped in the response sanitizer. Envelopes vary: list/status/change errors use `{ message, error: <string> }`; detail returns `{ subscription }`. `syncStripeBillingService` exists in the service and controller but has **no mounted route**.

## Endpoints

### `GET /api/subscriptions`

Query: `status`, `member_id`, `q`.

- `status` accepts lowercase values `active`, `inactive`, `cancel`, `cancelled`, `expired`, `switched`, `paused`, `pending`; `cancelled`/`canceled` normalize to `cancel`. `all` is ignored.
- `q` matches plan snapshot, promo code, Stripe subscription ID, member full name, member code and phone.
- Includes `member` (limited fields) and `payments` ordered descending.
- Returns `200 { data, total }` where `total` is the array length.
- Limitation: the list does not run the elapsed-subscription expiry update.

### `GET /api/subscriptions/:subscriptionId`

Returns `{ subscription }` with `member` and descending `payments`. Missing record returns `404` `'Subscription not found.'`.

### `PATCH /api/subscriptions/:subscriptionId/status`

Body: `status` (allowed: `active`, `inactive`, `cancel`, `cancelled`, `canceled`, `expired`, `switched`, `paused`, `pending`; `cancelled`/`canceled` normalize to `cancel`). Optional `end_date` or positive `extend_days` adjusts `end_date`.

- `200`: `{ message: 'Subscription status updated.', subscription }`
- `400`: invalid status.
- `404`: subscription not found.
- Errors serialize `error` as a string.

### `POST /api/subscriptions/:subscriptionId/change-plan`

Body requires `new_plan_id`. Optional: `promo_code`, `base_amount`, `paid_amount`, `start_date`, `payment_method` (default `cash`), `mobileProvider`/`mobile_provider`, `reference_id`, `payment_proof_url`.

Validation and behavior:

- Subscription must exist (`404`); target plan must exist (`404`) and be `active` (`400`).
- Supplied `base_amount` must equal the authoritative plan price, otherwise `400` `VALIDATION_ERROR`.
- Promotion must be found by code (`400`), active (`400`), effective on the Myanmar effective date (`400`); exhausted usage is `409`.
- `paid_amount` must be a valid number between `0` and the net total. When a balance is due, partial and zero payment are rejected with `400` `VALIDATION_ERROR` `'Full payment is required for a direct plan change.'`. A zero payment is permitted only when the net total is zero.
- Creates a new active subscription, marks the previous subscription `switched`, creates a payment whose item snapshot ends in `(Plan Change)`, and increments promotion usage.
- Returns `200` `{ message: 'Subscription plan changed.', previous_subscription, subscription, payment }`.

Limitations: JS `Date` parsing is retained for legacy date strings apart from strict ISO-style calendar checks; partial/zero installments through this direct endpoint are rejected while Baka member switch/settlement paths allow them. Live MySQL rollback and concurrency verification remains outstanding.

### Unmounted service

`syncStripeBillingService` updates Stripe identifiers/status, extends dates and records a `STP` payment, but no Express route invokes it.
