# Trainer management API

This reference covers `/api/trainers` in the pending working tree as of the 23 December 2026 documentation checkpoint. Trainer identity fields come from the linked Staff record and are managed through [Staff Management](staff-management.md); trainer routes manage the trainer profile.

## Authentication and access

All routes require authentication; missing auth returns `401`, unauthorized roles `403`.

| Method | Path | Roles |
|---|---|---|
| `GET` | `/api/trainers` | `TRAINER_READ`: Admin, Receptionist, Trainer |
| `GET` | `/api/trainers/:trainerId` | `TRAINER_READ`: Admin, Receptionist, Trainer |
| `POST` | `/api/trainers` | `TRAINER_CREATE`: Admin |
| `PUT` | `/api/trainers/:trainerId` | `TRAINER_UPDATE`: Admin |
| `DELETE` | `/api/trainers/:trainerId` | `TRAINER_DELETE`: Admin |

Accountant has no access. Trainer requests are scoped to the trainer profile linked through `Staff.userId` to the authenticated account: list returns only that trainer and detail returns `404` for any other (or for an unlinked Trainer account).

Responses use the centralized envelope for this router:

- List: `200 { data: { trainers, pagination: { page, limit, total, totalPages } } }`
- Detail/create/update: `{ data: { trainer } }` (`201` on create)
- Delete: `204` with empty body
- Errors: centralized `{ error: { code, message } }`.

## Query validation

The strict list validator accepts only `search`, `status`, `page`, `limit`.

- `search`: optional string, trimmed, maximum 150 characters; escaped LIKE match against Staff full name or `specialty`.
- `status`: exact `Active` or `Inactive` (case-sensitive).
- `page`: positive integer `1`–`1000000`, default `1`.
- `limit`: positive integer `1`–`100`, default `10`.
- Unknown query keys, invalid values or out-of-range numbers return `400` `VALIDATION_ERROR`.

`trainerId` path values must be positive integers up to `4294967295`.

## Trainer fields

Response trainer objects contain:

- `trainerId`, `staffId`
- `fullName`, `phone`, `email` — read from linked Staff (`contactEmail` is exposed as `email`)
- `specialty` (nullable, max 255)
- `sessionRate` (numeric)
- `bio` (nullable, max 10000)
- `status` (`Active` or `Inactive`)
- `createdAt`, `updatedAt`

## Create and update validation

Request bodies reject unknown fields.

- `POST /api/trainers` requires `staffId` (positive integer or digit string), `sessionRate`, and `status` (`Active` or `Inactive`). `specialty` and `bio` are optional (`null`/empty -> `null`), trimmed, and length-limited to 255 and 10000 code points.
- `sessionRate` accepts a finite JSON number or a decimal string matching `^\d+(?:\.\d{1,2})?$`, between `0` and `9999999999.99`.
- `PUT /api/trainers/:trainerId` accepts only `specialty`, `sessionRate`, `bio`, `status`; `staffId` is not allowed and fields are effectively required for rate/status by the validator. Identity is not editable through this route.
- Validation failures return `400` `VALIDATION_ERROR`.

## Service behavior and errors

- List orders by `trainerId ASC`, includes required Staff, and returns total count with `totalPages = ceil(total / limit)`.
- Create locks the Staff row, requires existing staff (`404` `STAFF_NOT_FOUND`), then creates the trainer in a transaction. Duplicate trainer for the same staff returns `409` `TRAINER_STAFF_CONFLICT`; foreign-key linkage failures return `409` `STAFF_LINK_CONFLICT`.
- Update locks the trainer row; missing returns `404` `TRAINER_NOT_FOUND` (`'Trainer record not found.'`).
- Delete removes only the trainer profile. Missing returns `404` `TRAINER_NOT_FOUND`. If class or other records reference the trainer, deletion is blocked with `409` `TRAINER_IN_USE`.

Limitations: trainer routes are in the pending working tree and not yet committed; verification is offline only (route/service tests with stubbed persistence). The `/api/class-schedules/trainers` active-trainer lookup remains separate and unchanged.
