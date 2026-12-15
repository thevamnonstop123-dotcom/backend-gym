# Authentication and account administration API

This reference documents implemented authentication, authorization, and account-administration behavior. It does not establish React frontend integration or document other gym-operation modules. For Staff records, compensation, account linking, employment status, and private images, see the [Staff Management API](staff-management.md).

## Endpoints

| Endpoint | Authentication | Purpose |
| --- | --- | --- |
| `POST /api/auth/login` | Public; CSRF header | Verify credentials and create a session family. |
| `POST /api/auth/refresh` | Refresh cookie; CSRF header | Rotate the refresh token. |
| `POST /api/auth/logout` | Refresh cookie; CSRF header | Revoke the matching session family. |
| `POST /api/auth/logout-all` | Bearer token | Revoke every session for the current user. |
| `GET /api/auth/me` | Bearer token | Return safe current-user data. |
| `POST /api/users` | Bearer token; Admin | Create an ordinary account. |

All JSON responses use `data` on success or `error` on expected failure. Password hashes, refresh tokens, token hashes, authentication versions, and session records are never returned.

## Login and access tokens

`POST /api/auth/login` accepts this JSON body:

```json
{
  "email": "staff.account@example.test",
  "password": "example-password"
}
```

Email is normalized by trimming and lowercasing. Passwords are unchanged and must contain 8–128 characters. The endpoint requires `X-CSRF-Protection: 1` and returns `200` on success:

```json
{
  "data": {
    "accessToken": "<access-token>",
    "user": {
      "userId": 12,
      "email": "staff.account@example.test",
      "role": { "roleId": 3, "name": "Trainer" }
    }
  }
}
```

It also sets the HttpOnly `refresh_token` cookie. Invalid credentials, inactive user accounts, and inactive linked Staff all return the same `401 INVALID_CREDENTIALS` response. For syntactically valid requests, unknown emails still perform Argon2id verification against a fixed non-secret dummy hash to reduce one account-dependent timing signal; this is not a guarantee of complete HTTP constant time.

Access tokens use HS256 and include the subject user ID, authentication version, token family, issuer, audience, issued-at, and expiry claims. The default access-token lifetime is 15 minutes. Send the token only in the Bearer header:

```http
Authorization: Bearer <access-token>
```

Authentication verifies signature, algorithm, expiry, issuer, audience, claim types, current user state, current database role, linked Staff state, authentication version, and a non-revoked session in the token family. Invalid, expired, revoked, inactive, or no-longer-eligible credentials return `401 AUTHENTICATION_REQUIRED`.

`GET /api/auth/me` returns:

```json
{
  "data": {
    "user": {
      "userId": 12,
      "email": "staff.account@example.test",
      "role": { "roleId": 3, "name": "Trainer" }
    }
  }
}
```

## Refresh rotation and replay detection

`POST /api/auth/refresh` reads only the HttpOnly `refresh_token` cookie. It accepts neither a request-body token nor a URL token, and it does not require a Bearer token. Send `X-CSRF-Protection: 1`.

Refresh tokens are random 32-byte opaque values. Only their SHA-256 hashes are stored. A successful refresh returns the same safe JSON shape as login and replaces the cookie with a new token. The default refresh lifetime is seven days; each successful rotation receives a new full configured lifetime while retaining the token family.

Rotation creates the replacement session and revokes the old session in one transaction. Reusing a previously rotated token revokes all remaining unrevoked sessions for that user and token family before returning `401 INVALID_REFRESH_TOKEN`; unrelated families remain unchanged. Because authentication checks the session family for every protected request, access tokens from the revoked family also fail on their next protected request. Frontends must coordinate refresh requests and avoid simultaneous refresh attempts.

## Logout and session revocation

### Normal logout

`POST /api/auth/logout` requires `X-CSRF-Protection: 1` but not a Bearer token. It uses the refresh cookie, revokes all unrevoked sessions in that matched user and token family, clears the cookie, and returns:

```json
{ "message": "Logged out." }
```

Missing, unknown, malformed, and already-revoked refresh cookies are idempotent: the response remains `200` and the browser cookie is cleared. Normal logout does not increment `authVersion`, but it invalidates access tokens from the revoked family on their next protected request because the middleware requires a live session in that family.

### Logout all

`POST /api/auth/logout-all` requires a valid Bearer token and is available to eligible users in all four system roles. It never accepts a target user ID. It revokes every unrevoked session of the authenticated user, increments that user's `authVersion`, clears the refresh cookie, and returns:

```json
{ "message": "Logged out from all sessions." }
```

The authentication-version change invalidates all existing access tokens for that user on their next protected request.

### Other revocation events

Staff deactivation revokes all sessions and increments `authVersion` for an ordinary linked account; see [Staff Management API](staff-management.md#employment-status). Changing `JWT_SECRET` invalidates access tokens cryptographically but does not revoke opaque refresh sessions. The local emergency revocation command revokes all sessions and increments authentication versions after a reviewed signing-key rotation; see [emergency local session revocation](#emergency-local-session-revocation).

### Emergency local session revocation

This is a local development recovery tool, not a production incident-response process. Stop the backend and other writers, run `npm run auth:revoke-all:dry-run`, and review the target and counts. The command requires `NODE_ENV=development`, loopback MySQL, the exact database name `otm_gym_dev`, a distinct test database, and a matching effective connection. To perform revocation, run `npm run auth:revoke-all` in an interactive terminal and enter `REVOKE ALL SESSIONS` when prompted. The tool cannot itself prove that other writers are stopped. See [known limitations](../context/PROJECT_STATE.md#operational-limitations-and-historical-audit).

## Authorization and account administration

The fixed roles are `Admin`, `Receptionist`, `Trainer`, and `Accountant`. Authorization reads the current database role on every protected request; it does not trust role values in a request, header, or token claim. There is no implicit Admin bypass. Role-level policies permit access to an operation, while feature services must enforce record-level and Limited restrictions where required by the [Role-Permission Matrix](../context/BUSINESS_RULES.md#access-control).

`POST /api/users` is Admin-only and accepts exactly:

```json
{
  "email": "ordinary.account@example.test",
  "password": "example-password",
  "role": "Receptionist"
}
```

The API creates an active account with `authVersion` zero and returns `201` with safe `data.user`. Only `Receptionist`, `Trainer`, and `Accountant` are API-assignable. Admin creation returns `403 ADMIN_PROVISIONING_FORBIDDEN`; unsupported roles or fields return `400 VALIDATION_ERROR`; duplicate account email returns `409 EMAIL_ALREADY_EXISTS`. The account is not automatically signed in.

Admin accounts are provisioned and managed only through restricted local interactive CLI commands. Account-listing helpers used by Staff Management are documented in the [Staff Management API](staff-management.md#account-administration-helpers).

## Browser integration, CORS, and CSRF

The trusted frontend origins are the exact origin values configured in `CORS_ALLOWED_ORIGINS`; the configuration rejects wildcards, paths, credentials, query strings, fragments, and duplicate origins. Browser JavaScript must not try to set `Origin` or `Cookie`: browsers manage those forbidden request headers.

For cookie-authentication requests—login, refresh, and normal logout—use `credentials: 'include'` and the required CSRF header:

```javascript
const response = await fetch(`${apiOrigin}/api/auth/login`, {
  method: 'POST',
  credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Protection': '1'
  },
  body: JSON.stringify({ email, password })
});
```

Protected API calls use the in-memory access token, not persistent browser storage:

```javascript
const response = await fetch(`${apiOrigin}/api/auth/me`, {
  headers: { Authorization: `Bearer ${accessToken}` }
});
```

Treat `401` as a prompt to clear or refresh stale authentication state, `403` as an authorization or CSRF failure that should not be retried unchanged, and `429` as a rate-limit response: wait for `Retry-After` before retrying. Coordinate refresh through one shared in-flight request to avoid triggering replay detection or refresh limits. On logout, clear the in-memory access token after the server response.

Protected staff images require an authorized fetch request; they are not public URLs. Create and later revoke an object URL when rendering one:

```javascript
const imageResponse = await fetch(`${apiOrigin}/api/staff/7/image`, {
  headers: { Authorization: `Bearer ${accessToken}` }
});
const objectUrl = URL.createObjectURL(await imageResponse.blob());
// Use objectUrl for an image, then call URL.revokeObjectURL(objectUrl) when finished.
```

The refresh cookie is HttpOnly, `SameSite=Lax`, scoped to `/api/auth`, and marked `Secure` in production. Exact-origin CORS is not authorization; backend authentication and authorization remain mandatory. An API response CSP does not secure a separately served React document; frontend CSP must be designed with the frontend.

## Rate limits and error responses

Login allows 20 requests per client IP per five-minute window. Refresh allows 60 requests per client IP per five-minute window. The two limits are independent, count all attempts, and run before password verification or refresh-session database work. Other endpoints, including logout and logout-all, do not use these authentication limiters.

When exceeded, the API returns `429` and standard rate-limit headers, including `Retry-After`:

```json
{
  "error": {
    "code": "AUTH_RATE_LIMITED",
    "message": "Too many authentication requests. Please try again later."
  }
}
```

Expected errors retain trusted codes and messages, for example:

```json
{
  "error": {
    "code": "CSRF_REJECTED",
    "message": "Request origin could not be verified."
  }
}
```

Unexpected exceptions return the generic response below. Arbitrary thrown messages are not exposed because only trusted, allowlisted application errors retain their details.

```json
{
  "error": {
    "code": "INTERNAL_SERVER_ERROR",
    "message": "An unexpected error occurred."
  }
}
```

The rate limiter is in-memory and process-local for the current single-instance private-LAN deployment. A future reverse proxy requires narrow, explicit `trust proxy` configuration before forwarded client addresses can be relied on.
