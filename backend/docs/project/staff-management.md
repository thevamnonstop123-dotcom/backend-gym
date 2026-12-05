# Staff Management API

This reference documents the implemented Staff Management and related Admin account-administration endpoints. It does not describe a frontend or unimplemented gym-operation modules. For login, sessions, browser authentication, and CORS/CSRF requirements, see the [authentication reference](authentication.md).

## Access and response shape

Every endpoint in this guide requires an eligible authenticated `Admin` account:

```http
Authorization: Bearer <access-token>
```

Missing or invalid authentication returns `401`; an authenticated non-Admin returns `403`. JSON Staff responses use this safe shape. `user` is `null` when no login account is linked.

```json
{
  "data": {
    "staff": {
      "staffId": 7,
      "fullName": "Example Staff",
      "phone": "09123456789",
      "contactEmail": "staff.contact@example.test",
      "position": "Trainer",
      "hireDate": "2026-01-15",
      "salaryType": "monthly",
      "baseSalary": "125000.00",
      "image": "c4d5f81d-04eb-43f9-b756-0e82119077ea.webp",
      "status": "Active",
      "user": {
        "userId": 12,
        "email": "staff.account@example.test",
        "status": "Active",
        "role": { "roleId": 3, "name": "Trainer" }
      }
    }
  }
}
```

The API never returns password hashes, authentication versions, sessions, token hashes, refresh tokens, or filesystem paths.

## Employment data and validation

Staff creation and replacement accept these JSON employment fields. Unknown fields are rejected.

| Field | Requirement |
| --- | --- |
| `fullName` | Required for create and replacement; non-empty string, maximum 150 characters. |
| `phone` | Optional or `null`; exactly 11 ASCII digits beginning with `09`. Non-null values are unique. |
| `contactEmail` | Optional or `null`; normalized email, maximum 254 characters. Non-null values are unique. It is separate from the login email. |
| `position` | Optional or `null`; non-empty string, maximum 100 characters. |
| `hireDate` | Optional or `null`; valid `YYYY-MM-DD` date that is not in the future. |
| `salaryType` and `baseSalary` | Both omitted or both `null`, or a valid pair. Types are `monthly`, `daily`, or `hourly`; salary is a non-negative decimal string with up to 10 integer digits and two fractional digits. Responses normalize salary to two decimal places. |

Full names are not unique. Inactive Staff records retain their phone and contact-email reservations. Salary information describes a compensation rate only; payroll is outside this API. JSON requests cannot set `image`.

## Create Staff

`POST /api/staff` creates an active Staff record and requires an `account` object in one of three modes.

```json
{
  "fullName": "Example Staff",
  "phone": "09123456789",
  "contactEmail": "staff.contact@example.test",
  "position": "Trainer",
  "hireDate": "2026-01-15",
  "salaryType": "monthly",
  "baseSalary": "125000",
  "account": { "mode": "none" }
}
```

| Account mode | Fields | Behavior |
| --- | --- | --- |
| `none` | `mode` only | Creates Staff without a login account. |
| `new` | `mode`, `email`, `password`, `role` | Creates and links a new active ordinary account in the same transaction. |
| `existing` | `mode`, `userId` | Links an existing active, unlinked ordinary account. |

For `new`, `role` may be `Receptionist`, `Trainer`, or `Accountant`; `Admin` is rejected with `403 ADMIN_PROVISIONING_FORBIDDEN`. Passwords are 8–128 characters and are stored only as Argon2id hashes. Existing-account linking preserves that account's role, credentials, status, and sessions. A duplicate account email returns `409 EMAIL_ALREADY_EXISTS`; already-linked accounts return `409 ACCOUNT_ALREADY_LINKED`. Contact conflicts return `409 STAFF_PHONE_ALREADY_EXISTS` or `409 STAFF_CONTACT_EMAIL_ALREADY_EXISTS`.

Success: `201` with `data.staff`.

## List and retrieve Staff

`GET /api/staff` supports database-side filtering and pagination:

| Query parameter | Requirement |
| --- | --- |
| `search` | Optional, maximum 100 characters; literal search across full name, phone, contact email, and position. |
| `status` | Optional `Active` or `Inactive`. |
| `page` | Optional positive integer; default `1`. |
| `limit` | Optional positive integer; default `10`, maximum `100`. |

Results are ordered by `staffId` ascending and use this response structure:

```json
{
  "data": {
    "staff": [],
    "pagination": { "page": 1, "limit": 10, "total": 0, "totalPages": 0 }
  }
}
```

`GET /api/staff/:staffId` returns `200` with `data.staff`; an invalid identifier returns `400 VALIDATION_ERROR`, and a missing Staff record returns `404 STAFF_NOT_FOUND`.

## Replace employment data

`PUT /api/staff/:staffId` replaces editable employment fields and returns `200` with `data.staff`. `fullName` is required. Optional employment fields omitted from the request become `null`, including both salary fields when both are omitted. Salary fields must still be supplied together when either is present.

The request cannot modify `user`, `userId`, account credentials, account status, Staff status, role, or `image`. Duplicate contact values return the corresponding `409` conflict code.

## Role changes and account assignment

### Change an ordinary account role

`PATCH /api/staff/:staffId/role` accepts only:

```json
{ "role": "Accountant" }
```

Allowed target roles are `Receptionist`, `Trainer`, and `Accountant`. The Staff record must have a linked ordinary account. Promotion to `Admin`, changes to an existing Admin account, and self-role changes return `403`. A Staff record with no account returns `409 STAFF_ACCOUNT_REQUIRED`. Assigning the current ordinary role is a successful no-op. Account status, employment status, email, credentials, sessions, and `authVersion` remain unchanged. The next protected request uses the current database role.

### Assign an account to existing Staff

`POST /api/staff/:staffId/account` requires an active Staff record with no existing account. It accepts either of these bodies:

```json
{
  "mode": "new",
  "email": "new.account@example.test",
  "password": "example-password",
  "role": "Trainer"
}
```

```json
{ "mode": "existing", "userId": 12 }
```

The `new` mode creates and links an ordinary account atomically. The `existing` mode requires an active, unlinked user with an API-assignable role and does not change that user's credentials, role, sessions, or status. Both modes reject Admin accounts with `403 ADMIN_PROVISIONING_FORBIDDEN`. Inactive Staff, already-linked Staff, and account-link conflicts return `409 STAFF_ACCOUNT_ASSIGNMENT_CONFLICT`; missing Staff or selected user returns `404 STAFF_NOT_FOUND` or `404 ACCOUNT_NOT_FOUND`.

Success: `200` with `data.staff`.

## Employment status

`PATCH /api/staff/:staffId/status` accepts exactly one field:

```json
{ "status": "Inactive" }
```

Allowed values are `Active` and `Inactive`. Staff employment status and `users.status` are independent. An unchanged allowed status is a successful no-op.

When ordinary linked Staff become inactive, one transaction changes only the Staff status, revokes all non-revoked sessions for the linked user, and increments that user's `authVersion`. The user account status is not changed. Reactivation does not restore sessions or reduce `authVersion`; a fresh login is required, and it still requires an active user account. The endpoint rejects Admin-linked Staff and self-deactivation with `403`.

Success: `200` with `data.staff`; missing Staff returns `404 STAFF_NOT_FOUND`.

## Private profile images

| Endpoint | Behavior |
| --- | --- |
| `POST /api/staff/:staffId/image` | Upload or replace an image; returns `200` with `data.staff`. |
| `GET /api/staff/:staffId/image` | Returns the private image bytes. |
| `DELETE /api/staff/:staffId/image` | Removes the image reference and stored file when present; returns `200` with `data.staff`. Repeating deletion succeeds. |

Upload uses `multipart/form-data` with exactly one file field named `image`, no text fields, and a maximum input size of 2 MiB. JPEG, PNG, and WebP content is signature- and decode-validated; valid input is normalized to generated WebP. The API rejects missing files with `400 IMAGE_REQUIRED`, malformed multipart input with `400 INVALID_IMAGE_UPLOAD`, oversized input with `413 IMAGE_TOO_LARGE`, and unsupported or invalid image content with `415 INVALID_IMAGE`.

Image retrieval returns `Content-Type: image/webp`, `Cache-Control: private, no-store`, and `X-Content-Type-Options: nosniff`. Retrieval of missing Staff or a Staff record with no available image returns `404 STAFF_NOT_FOUND` or `404 STAFF_IMAGE_NOT_FOUND`. Images are never public static files.

## Account-administration helpers

These Admin-only endpoints support Staff workflows:

| Endpoint | Response and rules |
| --- | --- |
| `GET /api/roles` | Returns `200` with `data.roles`, each containing `roleId` and `name`, ordered by name. It lists all four system roles; Admin is supported but not API-assignable. |
| `GET /api/users/unlinked?page=1&limit=10` | Returns active, unlinked accounts in API-assignable roles only. It excludes Admin and inactive accounts, orders by `userId` ascending, and returns `data.users` plus `data.pagination`. Defaults: page `1`, limit `10`; maximum limit `100`. |
| `POST /api/users` | Creates an active ordinary account from `email`, `password`, and `role`; returns `201` with safe `data.user`. It accepts only Receptionist, Trainer, or Accountant. |

Admin accounts are provisioned and managed only through the trusted local CLI. The API cannot create, promote, demote, link, or deactivate Admin accounts.

## Common errors

Expected errors use the shared format:

```json
{
  "error": {
    "code": "STAFF_CONTACT_EMAIL_ALREADY_EXISTS",
    "message": "The contact email is already assigned to another staff record."
  }
}
```

Representative codes are `VALIDATION_ERROR` (`400`), `AUTHENTICATION_REQUIRED` (`401`), `FORBIDDEN` (`403`), `STAFF_NOT_FOUND` (`404`), `EMAIL_ALREADY_EXISTS` (`409`), `STAFF_PHONE_ALREADY_EXISTS` (`409`), and `STAFF_CONTACT_EMAIL_ALREADY_EXISTS` (`409`). Unexpected failures return a generic `500 INTERNAL_SERVER_ERROR` response rather than internal persistence or filesystem details.
