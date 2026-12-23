# Membership plans, membership settings and aliases

This reference covers `/api/plans` and `/api/membership-plans` (the same router mounted under two prefixes) and `/api/membership-settings`.

## Authentication and access

All routes require authentication. Missing authentication returns `401`, unauthorized roles `403`.

| Routes | Roles |
|---|---|
| `GET /api/plans`, `GET /api/membership-plans`, `GET /:planId` | Admin, Receptionist, Accountant (`MEMBERSHIP_PLAN_READ`) |
| `POST`, `PATCH`/`PUT /:planId`, `PATCH /:planId/announce` | Admin (`MEMBERSHIP_PLAN_CREATE` / `MEMBERSHIP_PLAN_UPDATE`) |
| `GET /api/membership-settings` | Admin, Receptionist (`MEMBERSHIP_SETTINGS_READ`) |
| `PUT` / `PATCH /api/membership-settings` | Admin (`MEMBERSHIP_SETTINGS_UPDATE`) |

No `DELETE` route is mounted for membership plans. Responses use `{ data }` for plans and the settings object directly for settings. Errors pass through the centralized handler; membership-plan validation emits safe `VALIDATION_ERROR` errors.

## Membership plans

### Routes

| Method | Path | Result |
|---|---|---|
| `GET` | `/api/plans` or `/api/membership-plans` | `200 { data: [...] }` |
| `GET` | `/api/plans/:planId` | `200 { data: plan }`, `404` when missing |
| `POST` | `/api/plans` | `201 { data: plan }` |
| `PATCH` or `PUT` | `/api/plans/:planId` | `200 { data: plan }` |
| `PATCH` | `/api/plans/:planId/announce` | `200 { data: plan }` |

Path IDs use unsigned BIGINT identifier validation.

### Create/update validation

The membership-plan validator is strict and rejects unknown fields and duplicate aliases.

- `name`: required on create; trimmed non-empty string, maximum 100 code points.
- `tier`: nullable string, maximum 50.
- Duration: exactly one of `durationMonths`, `duration_months`, `duration`; integer `1`–`1200`.
- `price`: required on create; non-negative decimal string with up to 10 integer digits and 2 fractional digits, normalized to `x.yy`.
- `facilities`: array of strings (trimmed non-empty items) or `null`.
- `stripePriceId` (also accepted in updates as exposed field, but not `stripe_price_id` in the strict update set): nullable string, maximum 100.
- Effective dates: `effectiveFrom`/`effective_from` and `effectiveTo`/`effective_to`, each NaN-free calendar `YYYY-MM-DD` (or `null`), with `effectiveTo >= effectiveFrom`. Only one alias per field.
- `status`: `active` or `inactive`.
- `registrationFee`: accepted in update validation (decimal) but ignored by the service; the registration fee is owned by membership settings.
- Updates require at least one supported field.

### Responses and behavior

Normalized plan fields include `id`, `planId`, `plan_id`, `name`, `tier`, `duration` and `duration_months`, string `price`, `stripePriceId` / `stripe_price_id`, `status`, `announced`, `announced_at` / `announcedAt`, `history`, `facilities` and `benefits`.

- Create defaults `status` to `inactive` unless provided and appends a `created` history entry. `announced` is not a supported create field in the validator.
- Update records `updated` history with previous/current values.
- Updating `price` or `duration_months` on a plan referenced by any `Subscription` is rejected with `409` `MEMBERSHIP_PLAN_MATERIAL_CHANGE_FORBIDDEN`.
- Announce sets `announced = 1`, preserves or sets `announced_at`, and appends an `announced` history entry.

### List filters and limitations

The list validator accepts `search`, `tier`, `status`, `announced`, `page` and `limit`, but the service filters only on `tier`, `status` and `announced`, returns all matching plans ordered descending, and ignores `search`, `page` and `limit`. `tier` is not restricted to an enum on this route.

## Membership settings

### `GET /api/membership-settings`

Returns `200 { registration_fee: <number> }`. The service uses a single settings row (ID `1`) and creates it with default registration fee `30000.00` if missing.

### `PUT` / `PATCH /api/membership-settings`

Requires exactly one of `registration_fee` or `registrationFee` (not both) and rejects unknown fields. Value follows the decimal rule above (numbers are accepted for this route) and is normalized to two decimals.

- `200`: `{ registration_fee: <number> }`
- `400`: safe `VALIDATION_ERROR` for missing/duplicate/unknown/invalid fields.

Limitation: responses expose the fee as a JSON number rather than the stored decimal string.
