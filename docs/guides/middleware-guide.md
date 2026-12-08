# Middleware guide

Use this guide when adding or protecting an API route. Authentication verifies the current user, database role, linked Staff state, authentication version, and active session before a protected controller runs.

## Imports

```javascript
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const PERMISSIONS = require('../constants/rbac/permissions');
```

## Authentication requirements by endpoint

An endpoint without Bearer authentication may still have authentication-specific security controls. The current routes behave as follows:

| Endpoint | Bearer token | Refresh cookie | `X-CSRF-Protection: 1` | Rate limit |
| --- | --- | --- | --- | --- |
| `GET /api/health` | No | No | No | No |
| `POST /api/auth/login` | No | No | Required | 20 requests/IP per 5 minutes |
| `POST /api/auth/refresh` | No | Required | Required | 60 requests/IP per 5 minutes |
| `POST /api/auth/logout` | No | Used when present | Required | No authentication limiter |
| `POST /api/auth/logout-all` | Required | Cleared in response | No | No authentication limiter |
| `GET /api/auth/me` | Required | No | No | No authentication limiter |

Login, refresh, and logout are Bearer-free to establish, rotate, or revoke a cookie-backed session. They are not unrestricted endpoints. The complete browser, cookie, CSRF, and rate-limit contract is in the [authentication reference](../project/authentication.md).

## Router-level authentication and authorization

Apply `authenticate` once when every endpoint in a router requires a signed access token. Apply router-level `authorize` only when every endpoint has the same role policy. The implemented Staff router is the primary example:

```javascript
const express = require('express');
const PERMISSIONS = require('../constants/rbac/permissions');
const authenticate = require('../middleware/auth/authenticate');
const authorize = require('../middleware/auth/authorize');
const { listStaff, createStaff, getStaffById } = require('../controllers/staff.controller');
const {
  validateCreateStaff,
  validateListStaff,
  validateStaffId
} = require('../validators/staff.validator');

const router = express.Router();

router.use(authenticate);
router.use(authorize(...PERMISSIONS.STAFF_MANAGEMENT));
router.get('/', validateListStaff, listStaff);
router.post('/', validateCreateStaff, createStaff);
router.get('/:staffId', validateStaffId, getStaffById);
```

The execution order is `authenticate` → `authorize` → route validator → controller → service. After authentication, controllers may use only the safe request context:

```javascript
req.user.userId;
req.user.email;
req.user.role.name;
```

Do not omit validators when adding a route. The full Staff router also uses `validateChangeStaffRole`, `validateAssignStaffAccount`, `validateStaffStatus`, `validateUpdateStaff`, and `validateStaffId` before its corresponding controller. The image route additionally places `parseStaffImage` after `validateStaffId`; authentication and authorization execute before multipart parsing.

## Route-specific authorization

Use route-specific policies when operations in one router allow different roles. Payment Management is not implemented; the controllers and validators below are hypothetical names. The `PERMISSIONS.PAYMENT_*` constants do exist and match the Role-Permission Matrix.

```javascript
// Hypothetical future Payment Management router.
router.use(authenticate);

router.get('/', authorize(...PERMISSIONS.PAYMENT_READ), validateListPayments, listPayments);
router.post('/', authorize(...PERMISSIONS.PAYMENT_CREATE), validateCreatePayment, createPayment);
router.patch('/:paymentId', authorize(...PERMISSIONS.PAYMENT_UPDATE), validatePaymentId, validateUpdatePayment, updatePayment);
router.delete('/:paymentId', authorize(...PERMISSIONS.PAYMENT_DELETE), validatePaymentId, deletePayment);
```

Use the centralized `PERMISSIONS` policy rather than listing role strings in every route. Authentication must always run before authorization.

## Record-level checks and safe responses

`authorize` decides whether a role can enter an operation. The service must still enforce Limited restrictions and ownership rules, such as confirming that a trainer is assigned to a requested class or that a notification belongs to the current user. See the [Role-Permission Matrix](../project/role-permission-matrix.md).

Controllers should return explicit safe serializers, not whole Sequelize instances. Services own business rules, persistence coordination, and state-dependent checks.

## Error behavior

The centralized error handler formats expected application errors and hides unexpected exception details.

| Condition | Status and code |
| --- | --- |
| Missing, malformed, expired, revoked, or ineligible Bearer credentials | `401 AUTHENTICATION_REQUIRED` |
| Authenticated user lacks a required role | `403 FORBIDDEN` |
| Missing or untrusted CSRF request | `403 CSRF_REJECTED` |
| Invalid fields, types, parameters, or identifiers | `400 VALIDATION_ERROR` |
| JSON body exceeds 100 KiB | `413 PAYLOAD_TOO_LARGE` |
| Staff image exceeds 2 MiB | `413 IMAGE_TOO_LARGE` |
| Login or refresh rate limit exceeded | `429 AUTH_RATE_LIMITED`, with `Retry-After` |
| Unexpected exception | `500 INTERNAL_SERVER_ERROR` with a generic message |

Authentication failure example:

```json
{ "error": { "code": "AUTHENTICATION_REQUIRED", "message": "Authentication is required." } }
```

Authorization failure example:

```json
{ "error": { "code": "FORBIDDEN", "message": "You do not have permission to perform this action." } }
```

For complete authentication errors, browser integration, and session behavior, see the [authentication reference](../project/authentication.md). For Staff contracts and image errors, see the [Staff Management API](../project/staff-management.md).

## Common mistakes

| Mistake | Correct approach |
| --- | --- |
| Treating Bearer-free authentication endpoints as unsecured | Preserve their CSRF and applicable rate-limit middleware. |
| Trusting `req.body.role` or a client header | Use `req.user.role`, loaded from the current database role. |
| Using an Admin-only policy for every mixed-permission route | Apply the correct operation-specific policy to each route. |
| Treating Limited access as unrestricted CRUD | Add ownership or relevance checks in the service. |
| Putting `authorize` before `authenticate` | Always authenticate first. |
| Returning a whole model instance | Serialize explicit safe fields. |
