# Authentication API

## Implemented endpoints

The implemented authentication and user endpoints are:

- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `POST /api/auth/logout-all`
- `GET /api/auth/me`
- `POST /api/users` (Admin only)
- `GET /api/roles` (Admin only)
- `GET /api/users/unlinked` (Admin only)

### Login

`POST /api/auth/login` accepts a JSON body:

```json
{
  "email": "user@example.com",
  "password": "your password"
}
```

Email is trimmed and lowercased. Passwords are not trimmed or changed and must meet the 8 to 128 character policy.

On success, the endpoint returns `200 OK` with an access token and safe user information:

```json
{
  "data": {
    "accessToken": "...",
    "user": {
      "userId": 1,
      "email": "user@example.com",
      "role": { "roleId": 1, "name": "Admin" }
    }
  }
}
```

The refresh token is sent only in the `refresh_token` HttpOnly cookie. The cookie uses `SameSite=Lax`, is scoped to `/api/auth`, and uses `Secure` in production HTTPS environments.

Invalid credentials, inactive users, and inactive linked staff records return the same `401` response. Invalid request fields return `400`.

## Bearer authentication

Protected endpoints require the access token returned by login:

```http
Authorization: Bearer <access-token>
```

`GET /api/auth/me` returns the current safe user details:

```json
{
  "data": {
    "user": {
      "userId": 1,
      "email": "user@example.com",
      "role": { "roleId": 1, "name": "Admin" }
    }
  }
}
```

The authentication middleware verifies the HS256 signature, expiry, issuer, audience, and required claims. It then reads the current user, role, optional staff record, and active refresh-token session from MySQL. Missing, malformed, invalid, expired, revoked, or no-longer-eligible credentials return `401`. Unexpected configuration or database failures use the centralized generic server-error response.

## Route authorization

Feature routes must authenticate first, then list the roles that are explicitly allowed:

```javascript
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ROLES = require('../constants/roles');

router.get('/example', authenticate, authorize(ROLES.ADMIN), handler);
router.get('/shared', authenticate, authorize(ROLES.ADMIN, ROLES.RECEPTIONIST), handler);
```

Authorization reads `req.user.role.name`, which authentication obtains from the current database record. Missing authentication context returns `401`; a known but unpermitted role, or an unknown role, returns `403`. There is no implicit Admin bypass.

## Refresh-token rotation

`POST /api/auth/refresh` uses only the `refresh_token` HttpOnly cookie. It does not accept a refresh token in a request body, URL, or Authorization header.

On success, it returns `200` with a new access token and safe user information, and replaces the cookie with a new opaque refresh token. The refresh token lifetime is sliding: every successful rotation receives the configured full lifetime (seven days by default), while access tokens retain their configured 15-minute lifetime.

The server hashes the submitted token, verifies its active session, current user, linked staff status, and current role, then atomically creates a replacement session and revokes the old session. The token family remains stable. If a previously rotated token is used again, the server revokes remaining active sessions in that user and family before returning `401` and clearing the cookie. Unrelated families are not revoked.

The frontend must avoid simultaneous refresh requests. A concurrent request using an already-rotated token is treated as reuse and invalidates the active family.

## Logout and session revocation

`POST /api/auth/logout` uses only the `refresh_token` cookie and does not require an access token. It revokes unrevoked sessions in that token's user and family, preserves other families and session history, clears the cookie, and returns:

```json
{ "message": "Logged out." }
```

The endpoint is idempotent: missing, unknown, and already revoked cookies still clear the local cookie and return `200`. A recognized rotated token revokes only its associated family.

`POST /api/auth/logout-all` requires Bearer authentication and always acts on the authenticated user. It ignores request-body targets, revokes all of that user's active sessions, increments `authVersion`, clears the refresh cookie, and returns:

```json
{ "message": "Logged out from all sessions." }
```

The frontend should clear its stored access token after either endpoint succeeds. `logout-all` invalidates existing access tokens through the `authVersion` check; normal logout invalidates the current refresh-token family.

## Admin account creation

`POST /api/users` requires Bearer authentication and the `Admin` role. It accepts only `email`, `password`, and one fixed system-role name:

```json
{
  "email": "reception@example.com",
  "password": "at-least-eight-characters",
  "role": "Receptionist"
}
```

The endpoint normalizes the email, applies the 8–128 character password policy, hashes the password with Argon2id, and creates an active account with authentication version `0`. It returns `201` with safe account and role data. Duplicate emails return `409`; invalid fields or roles return `400`. It does not create a staff record or sign in the new account.

## Staff-account selection

## Staff Management API

All Staff Management endpoints require an authenticated Admin account. They return safe staff or account data only.

When supplied, `phone` must be exactly 11 ASCII digits beginning with `09`; it may otherwise be `null`.

Non-null Staff phone and contact-email values are unique, including values held by inactive Staff records. Names are not unique, and contact email is separate from an account login email. `POST /api/staff` and `PUT /api/staff/:staffId` return `409` with `STAFF_PHONE_ALREADY_EXISTS` or `STAFF_CONTACT_EMAIL_ALREADY_EXISTS` when a contact value belongs to another Staff record. Updating a record without changing its own contact values remains valid.

| Endpoint | Purpose |
| --- | --- |
| `GET /api/roles` | List the four supported system roles. |
| `GET /api/users/unlinked` | List active, unlinked accounts in API-assignable roles with bounded pagination. |
| `POST /api/staff` | Create a staff record, optionally with a permitted ordinary account. |
| `GET /api/staff` | List staff with database-side search, status filtering, and pagination. |
| `GET /api/staff/:staffId` | Return one staff record. |
| `PUT /api/staff/:staffId` | Replace editable employment fields. |
| `PATCH /api/staff/:staffId/role` | Change an ordinary linked account's role. |
| `POST /api/staff/:staffId/account` | Link a new or existing ordinary account to active, unlinked staff. |
| `PATCH /api/staff/:staffId/status` | Activate or deactivate ordinary staff employment. |
| `POST /api/staff/:staffId/image` | Upload or replace a Staff profile image. |
| `GET /api/staff/:staffId/image` | Retrieve a Staff profile image. |
| `DELETE /api/staff/:staffId/image` | Remove a Staff profile image. |

The API cannot create, promote, demote, link, or deactivate Admin accounts. Those operations are limited to the trusted local Admin CLI described below.

`GET /api/roles` is an Admin-only lookup endpoint. It returns the four supported system roles as `roleId` and `name`, in deterministic name order. The system roles are `Admin`, `Receptionist`, `Trainer`, and `Accountant`; only Receptionist, Trainer, and Accountant are API-assignable. `Admin` remains visible as a system role but cannot be created or assigned through an API.

`GET /api/users/unlinked?page=1&limit=10` is also Admin-only. It returns active, unlinked accounts in an API-assignable role. Admin accounts, inactive accounts, and any account with a staff record are excluded, regardless of the staff record's status. `page` defaults to `1`; `limit` defaults to `10` and cannot exceed `100`. The response contains only safe account and role fields plus `page`, `limit`, `total`, and `totalPages` metadata. Invalid pagination values return `400`.

## Staff compensation fields

`POST /api/staff` and `PUT /api/staff/:staffId` accept optional `salaryType` and `baseSalary`. `salaryType` is `monthly`, `daily`, or `hourly`; `baseSalary` is a non-negative decimal string with at most 10 integer digits and two fractional digits. The API returns `baseSalary` as a string with exactly two fractional digits, avoiding JavaScript floating-point conversion.

The fields must be provided as a valid pair or both be `null`. Salary fields omitted during staff creation are saved as `null`. `PUT` replaces employment data, so omitting both salary fields clears both values. Invalid, negative, incomplete, out-of-range, scientific-notation, or over-precision amounts return `400`.

Safe Staff responses include `salaryType`, `baseSalary`, and `image`; `image` is a file reference only. JSON requests cannot set `image`; the protected image endpoints manage it separately. Salary configuration records compensation rates only and does not implement payroll processing.

## Staff profile images

The Admin-only image endpoints use `multipart/form-data` with exactly one `image` file and no text fields. Supported JPEG, PNG, and WebP binary signatures are checked before Sharp is invoked; client MIME headers and file names are ignored. The decoded format must match the detected signature. Accepted input is decoded and verified before it is resized without enlargement to fit within `512 × 512`, converted to WebP, and stripped of unnecessary metadata. The input limit is 2 MiB and decoded input dimensions cannot exceed `4096 × 4096`; SVG, animated, corrupt, and unsupported images are rejected.

`GET /api/staff/:staffId/image` returns only `image/webp` with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`. The uploads directory is private and never exposed through Express static-file middleware. The database stores only a generated relative `.webp` reference; JSON Staff create and update requests still reject direct `image` mutation.

## Staff role changes

`PATCH /api/staff/:staffId/role` is Admin-only and accepts one API-assignable role name:

```json
{ "role": "Accountant" }
```

It returns `200` with the safe staff response. It changes only the linked user's role; account status, employment status, email, credentials, sessions, and `authVersion` are unchanged. Reassigning the current ordinary role succeeds without an unnecessary update.

The endpoint returns `404` for an unknown staff record, `409` when staff has no linked account, `400` for an invalid role or unknown body field, and `403` for Admin promotion, changes to an Admin account, or a self-role change. The API cannot create, promote, demote, or deactivate Admin accounts; Admin provisioning remains restricted to the trusted local CLI.

Access tokens do not contain a role claim. Authentication reads the current role from MySQL for every protected request, so an ordinary role change affects subsequent authenticated requests using an existing access token.

## Staff account assignment

`POST /api/staff/:staffId/account` is Admin-only and links an account to an existing Active staff record. It accepts either a new ordinary account (`mode: "new"` with `email`, `password`, and `role`) or an existing account (`mode: "existing"` with `userId`). It returns `200` with the safe staff response.

The staff record must be unlinked and Active. Existing accounts must be Active, unlinked, and hold Receptionist, Trainer, or Accountant. New accounts use the same password and email validation as account creation. Admin accounts cannot be created or linked through this API; they remain CLI-only. Missing staff or selected accounts return `404`; inactive or already-linked staff/accounts and duplicate emails return `409`; invalid input returns `400`; and Admin account operations return `403`.

## Staff employment status

`PATCH /api/staff/:staffId/status` is Admin-only and accepts exactly `{ "status": "Active" }` or `{ "status": "Inactive" }`. It returns `200` with the safe staff response. It rejects missing staff with `404`, an Admin-linked target or self-deactivation with `403`, and invalid request bodies with `400`.

Employment status is independent of `users.status`. Deactivating ordinary linked staff leaves the user account status unchanged, revokes all active sessions, and increments `authVersion` atomically. Reactivation does not restore those sessions or reduce `authVersion`; a fresh login is required, and an inactive user account remains ineligible. Resource ownership and module-specific record-level authorization will be added with their relevant features according to the [Role-Permission Matrix](role-permission-matrix.md).

Admin account status is not changed by an API. The trusted local CLI provides `npm run admin:deactivate` and `npm run admin:reactivate`; it requires confirmation, preserves at least one eligible Admin, and follows the same session invalidation rules on deactivation.

## Planned work and frontend considerations

The frontend must store access tokens safely, clear them after logout, and avoid simultaneous refresh requests. Before deploying a frontend from a different site, define and implement an origin/CSRF protection strategy for the cookie-based refresh and logout routes.
