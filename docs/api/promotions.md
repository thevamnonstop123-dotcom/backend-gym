# Promotions API

This reference covers `/api/promotions`. Promotions created here are consumed by member registration, renewal, plan switching, subscription change-plan and daily-pass checkout.

## Authentication and access

All routes require authentication. The mount is wrapped in the response sanitizer.

| Route | Roles |
|---|---|
| `GET /api/promotions`, `GET /api/promotions/:promotionId` | Admin, Receptionist, Accountant (`DISCOUNT_PROMOTION_READ`) |
| `POST /api/promotions`, `PUT /api/promotions/:promotionId`, `PATCH /api/promotions/:promotionId/announce` | Admin (`DISCOUNT_PROMOTION_CREATE` / `DISCOUNT_PROMOTION_UPDATE`) |

Responses use `{ success: true, data }`; create adds `message: 'Promotion created successfully.'` (`201`), update `'Promotion updated successfully.'` (`200`), announce `'Promotion announced successfully.'` (`200`). Errors use the centralized handler; the service emits `code` values such as `PROMOTION_NOT_FOUND`, `PROMOTION_CODE_ALREADY_EXISTS` and `VALIDATION_ERROR` where marked safe.

## Validation and aliases

The routes call the controller directly without the standalone promotion validator middleware. The controller/service normalize aliases and accept partial updates.

- `code`: required on create, trimmed, uppercased, maximum 50 Unicode code points. Duplicate code returns `409` `PROMOTION_CODE_ALREADY_EXISTS`. Changing code after `used_count > 0` returns `400`.
- `title`: required on create, trimmed, maximum 120 code points.
- `applicable_to`: aliases `applicable_to`, `applicableTo`, `target_type`, `targetType`; normalized to `membership`, `daily_pass` or `both` (default `membership`).
- `benefit_type` / `benefitType` (default `discount_percent`): `discount_percent`, `discount_amount` or `bonus_days`.
  - `discount_percent`: required for that type, `0.01`–`100`.
  - `discount_amount`: required, `>= 0`.
  - `bonus_days`: required integer `1`–`2147483647`.
  - Unused benefit fields are nulled.
- `max_uses` / `maxUses`: optional integer `1`–`2147483647`.
- `start_date` / `startDate`, `end_date` / `endDate`: strict `YYYY-MM-DD` calendar dates or null; `end_date` must not precede `start_date`.
- `description`: string, string array or JSON array normalized to an array or `null`.
- `status`: create defaults to inactive unless dates/usage resolve it expired. Update computes status via `resolveStatus` using supplied `status` (if any), end date, max uses and used count.
- `announced`: boolean.

## List and detail

`GET /api/promotions` returns all promotions ordered descending for Admin and Accountant. For Receptionist it returns only rows that are `announced`, `is_available` and `status === 'active'`.

`GET /api/promotions/:promotionId` returns a serialized promotion; missing returns `404` `PROMOTION_NOT_FOUND`.

Serialization includes `id`, the row's fields, normalized `status`, `applicable_to`, `description`, plus computed flags:

- `is_expired`: end date before the local system date or stored status expired.
- `is_usage_exhausted`: `used_count >= max_uses`.
- `is_available`: effective status is `active`.

## Update and announce

- Expired promotions cannot be edited (`400` `'Expired promotions cannot be edited. Create a new promotion instead.'`).
- Announce sets `announced: true`, sets `announced_at` if absent, resolves status to active unless expired/exhausted, and appends an `announced` history entry.

## Discount and usage boundaries

- When payments/subscriptions apply promotions, discounts are clamped so base amounts do not go negative (`PRM-03` zero-floor behavior currently implemented; reject-vs-zero-floor policy remains an owner decision).
- Usage is incremented for applied paid registration/renewal/switch/change-plan/daily-pass checkout flows when the promotion was resolved.
- Expiry is computed at read time using the local system date (`end_date < today`); the business timezone for promotion expiry remains an unresolved policy decision.
