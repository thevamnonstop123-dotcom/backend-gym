# Request lifecycle

This is a **future** example; authentication, RBAC, member creation, and database persistence are not implemented by the current scaffold. It shows how `POST /api/members` should travel once those features are approved.

```mermaid
sequenceDiagram
  participant UI as React client
  participant X as Express + JSON parser
  participant R as Member route
  participant A as Auth / RBAC (planned)
  participant V as Validation (planned)
  participant C as Controller
  participant S as Member service
  participant DB as Sequelize + MySQL (planned)
  UI->>X: POST /api/members JSON
  X->>R: parsed request
  R->>A: authenticate then authorize
  A->>V: next()
  V->>C: valid data
  C->>S: createMember(data)
  S->>DB: transaction / queries
  DB-->>S: member
  S-->>C: result
  C-->>UI: 201 JSON
```

1. React sends JSON using the agreed API contract.
2. Express receives it; `express.json` parses a bounded body.
3. The route matches `POST /api/members` and composes middleware in order.
4. Planned authentication verifies identity.
5. Planned authorization checks the identity’s permitted action.
6. Planned validation verifies field shape and normalization.
7. The controller extracts validated data and calls a service.
8. The service evaluates membership rules.
9. Planned Sequelize issues MySQL queries, using transactions when needed.
10. The controller maps the result to a `201` response.
11. Any error reaches the central error handler, which returns the consistent JSON error contract.

`next()` hands control to the next middleware. Middleware runs in registration order. It short-circuits by sending a response—for example, an unauthenticated request returns `401` and never reaches validation or the controller. Calling `next(error)` (or an async Express 5 handler rejecting) skips normal handlers and enters four-argument error middleware.

## Error meaning

| Status | Meaning in a future OTM Gym API |
| --- | --- |
| 400 | malformed JSON or invalid fields, such as a nonnumeric payment amount |
| 401 | no valid authenticated identity |
| 403 | authenticated staff account lacks permission |
| 404 | requested resource or API route is absent |
| 409 | request conflicts with current state, such as a duplicate email caught by a uniqueness constraint |
| 500 | unexpected server failure; details are not exposed to clients |

The existing `/api/health` route exercises the route → controller → response portion today. Unknown routes under `/api` already use the documented `404` JSON shape.
