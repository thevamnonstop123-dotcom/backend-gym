# Middleware guide

Use this guide when adding a protected backend route. The existing middleware checks the current user, role, linked staff status, authentication version, and active session before a controller runs.

## Imports

```javascript
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const PERMISSIONS = require('../constants/permissions');
```

## Public and authenticated endpoints

Public endpoints do not use Bearer authentication:

- `GET /api/health`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`

`GET /api/auth/me` and `POST /api/auth/logout-all` are authenticated endpoints available to the four fixed system roles. Authentication reads the current role from MySQL; do not trust a role supplied by the client.

## Router-level authentication

Apply `authenticate` once when every route in a module needs a signed Bearer token.

```javascript
// Future Staff Management router
router.use(authenticate);
```

After it succeeds, the controller can use safe current-user details:

```javascript
req.user.userId;
req.user.email;
req.user.role.name;
```

## Router-level authorization

Use router-level authorization only when every route has the same permission. Staff Management is Admin-only in the assignment matrix.

```javascript
// Future Staff Management router
router.use(authenticate);
router.use(authorize(...PERMISSIONS.STAFF_MANAGEMENT));

router.get('/', listStaff);
router.post('/', createStaff);
```

## Route-specific authorization

Use route-specific authorization when operations have different permissions. Payment Management is a mixed-permission example: Receptionists can create and read, Accountants can create, read, and update, and only Admin can delete.

```javascript
// Future Payment Management router
router.use(authenticate);

router.get('/', authorize(...PERMISSIONS.PAYMENT_READ), listPayments);
router.post('/', authorize(...PERMISSIONS.PAYMENT_CREATE), createPayment);
router.patch('/:paymentId', authorize(...PERMISSIONS.PAYMENT_UPDATE), updatePayment);
router.delete('/:paymentId', authorize(...PERMISSIONS.PAYMENT_DELETE), deletePayment);
```

The execution order is: `authenticate` → `authorize` → request validator → controller → service. Use a centralized `PERMISSIONS` constant rather than listing role names in every route.

## Record-level checks

`authorize` checks whether a role may enter an operation. The service must still enforce Limited restrictions, such as confirming that a trainer accesses only their own class, booking, attendance, or permitted member details. See the [Role-Permission Matrix](../project/role-permission-matrix.md).

## Common mistakes

| Mistake | Correct approach |
| --- | --- |
| Trusting `req.body.role` or a client header | Use `req.user.role`, which authentication loaded from the database. |
| Applying an Admin-only policy to every payment route | Use the operation-level payment policies shown above. |
| Applying a broad module policy to a mixed-permission router | Put `authorize(...PERMISSIONS.OPERATION)` on each affected route. |
| Treating a Limited policy as full CRUD access | Add the ownership or relevance check in the service. |
| Putting `authorize` before `authenticate` | Always authenticate first. |

## Expected errors

Missing, malformed, expired, or invalid authentication returns `401`:

```json
{ "error": { "code": "AUTHENTICATION_REQUIRED", "message": "Authentication is required." } }
```

An authenticated user without the allowed role returns `403`:

```json
{ "error": { "code": "FORBIDDEN", "message": "You do not have permission to perform this action." } }
```

For API contracts and session behavior, see the [Authentication API](../project/authentication.md). For the complete role matrix and Limited restrictions, see the [Role-Permission Matrix](../project/role-permission-matrix.md).
