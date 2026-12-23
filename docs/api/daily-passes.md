# Daily passes API

This reference describes daily-pass catalog plans (`/api/daily-pass-plans`) and daily-pass transactions (`/api/daily-passes`) plus the checkout entry points under `/api/payments/daily-pass/checkout` and `payment_type: 'daily'`.

## Authentication and access

| Route group | Roles |
|---|---|
| `GET /api/daily-pass-plans`, `GET /:dailyPassId`, `GET /api/daily-passes`, `GET /:dailyPassId` | Admin, Receptionist, Accountant (`DAILY_PASS_READ`) |
| `POST`, `PUT`, `PATCH` daily-pass plans and `PATCH /:dailyPassId/announce` | Admin (`DAILY_PASS_CREATE` / `DAILY_PASS_UPDATE`) |
| `PATCH /api/daily-passes/:dailyPassId/status` | Admin (`DAILY_PASS_UPDATE`) |
| `POST /api/daily-passes/:dailyPassId/check-in` | Admin, Receptionist (`ATTENDANCE_CREATE`) |
| `POST /api/payments/daily-pass/checkout` (or `POST /api/payments` with `payment_type: 'daily'`) | Admin, Receptionist, Accountant (`PAYMENT_CREATE`) |

No `DELETE` route is mounted for daily-pass plans. Daily-pass plan responses use `{ data }`; transaction list uses `{ data, total }`; transaction detail/updates use `{ dailyPass }`.

## Daily-pass plans

### Routes

| Method | Path |
|---|---|
| `GET` | `/api/daily-pass-plans` |
| `GET` | `/api/daily-pass-plans/:dailyPassId` |
| `POST` | `/api/daily-pass-plans` |
| `PUT` / `PATCH` | `/api/daily-pass-plans/:dailyPassId` |
| `PATCH` | `/api/daily-pass-plans/:dailyPassId/announce` |

### Validation

The validator is strict: unknown body/query fields and invalid param IDs return `400` safe `VALIDATION_ERROR`. IDs must be unsigned BIGINT strings.

- Create requires exactly one of `tier` or `name` (not both); value is trimmed, lowercased and limited to `express`, `standard` or `premium`; otherwise `'Tier must be express, standard, or premium.'`.
- `price`: required on create; non-negative decimal string, up to 10 integer digits and 2 fractional digits, normalized `x.yy`.
- `facilities`: string array or `null`.
- `status`: `active` or `inactive`.
- `announced`: boolean.
- Updates require at least one field; tier/name alias exclusivity still applies.

### Behavior and limits

Normalized plan fields include `id`, `dailyPassId`, `daily_pass_id`, `tier`, `name` (equal to tier), string `price`, `facilities`, `status`, `announced`, `announced_at` / `announcedAt`, `history`, `createdAt` and `created_at`.

- Create defaults `status` to `inactive`, `announced` to `false` and appends `created` history.
- Duplicate tier on create or update returns `409` `DAILY_PASS_TIER_ALREADY_EXISTS` (safe envelope).
- Updating tier or price while payments reference the plan returns `409`.
- Announce sets `announced = 1`, sets/preserves `announced_at` and appends `announced` history.
- List validation accepts `search`, `tier`, `status`, `announced`, `page`, `limit`, but the service filters only `status` and `tier`, ignores `search`/`announced`/pagination and returns all matches.
- Missing record returns `404` `{ message: 'Daily pass plan not found' }`.

## Daily-pass transactions

### `GET /api/daily-passes`

Query: `status`, `visit_date`, `q`. Guests are expired first. Reads `Payment` rows with `payment_type: 'daily'` and maps each to fields including `id`, `daily_pass_id`, `payment_id`, `receipt_no`, `plan_id`, `pass_name`, `guest_name`, `guest_phone`, `full_name`, `phone`, `visit_date`, `guest_status`, `active_until`, `payment_status`, `status`, plus included `guest` and `dailyPass`. Returns `200 { data, total }`.

### `GET /api/daily-passes/:dailyPassId`

The identifier is a **payment ID** (`Payment.payment_id` where `payment_type = 'daily'`). Returns `200 { dailyPass }` using the same mapping; missing returns `404` `'Daily pass record not found.'`.

### `PATCH /api/daily-passes/:dailyPassId/status`

Body: `{ status }` limited to `active`, `inactive`, `blocked`. The payment record must exist (`404`) and have a linked guest, otherwise `400` `'This daily pass record has no linked guest.'`.

- `200`: `{ message: 'Daily pass status updated.', dailyPass }`
- Updates the linked `Guest.status`.

### `POST /api/daily-passes/:dailyPassId/check-in`

Requires `ATTENDANCE_CREATE`. **Implementation mismatch:** this route loads `DailyPass.findByPk(dailyPassId)` from the plan catalog table rather than a payment/guest transaction. It rejects a plan row whose status is `'cancelled'`, then sets that plan row's `status = 'used'` and `checked_in_at`. It returns `200` `{ message: 'Daily pass checked in successfully.', dailyPass }`; missing plan returns `404`. This schema/behavior mismatch is unresolved and should not be treated as guest attendance tracking.

## Checkout

`POST /api/payments/daily-pass/checkout`, or `POST /api/payments` with `payment_type: 'daily'` (which requires `PAYMENT_CREATE`; the generic POST workflow does not additionally require `SUBSCRIPTION_CREATE` for daily).

Body requirements and rules:

- `guest_name` and `guest_phone` are required.
- `plan_id` must reference an active, announced daily-pass plan; otherwise `400` `'The selected daily pass plan is unavailable.'`.
- `status` may be `paid`, `pending` or `failed` (default `paid`); `partial` is rejected (`400`). Pending/failed requests cannot include a paid amount.
- A `paid` checkout requires `paid_amount >= net total` when supplied; a price `<= 0` is rejected.
- Promotion lookup is by code; invalid/unknown codes are ignored here and usage increments only on paid checkout.
- On `paid`, the guest is created or updated (blocked guests return `403`), `active_until` is extended using visit date and bonus days, and `visit_count` increments. Receipt numbers use the `PAS` prefix.
- Returns `201` `{ message: 'Daily pass checkout completed.', payment, guest, daily_pass_id }` (generic `/api/payments` adds audit stripping for non-Admin).

Limitations: `visit_date` and other date inputs use JS date handling; the response snapshot names are subject to the 255-character snapshot validation described in [Payments and receipts](payments-and-receipts.md). No live MySQL verification was performed for this documentation checkpoint.
