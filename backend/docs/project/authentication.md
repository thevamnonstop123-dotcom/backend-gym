# Authentication API

## Implemented endpoints

The implemented authentication and user endpoints are:

- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `POST /api/auth/logout-all`
- `GET /api/auth/me`
- `POST /api/users` (Admin only)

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

## Planned work and frontend considerations

Staff deactivation/reactivation workflows are not implemented yet. Resource ownership and module-specific record-level authorization will be added with their relevant features according to the [Role-Permission Matrix](role-permission-matrix.md).

The frontend must store access tokens safely, clear them after logout, and avoid simultaneous refresh requests. Before deploying a frontend from a different site, define and implement an origin/CSRF protection strategy for the cookie-based refresh and logout routes.
