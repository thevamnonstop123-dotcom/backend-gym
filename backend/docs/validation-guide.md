# Validation guide

Validation is layered. A valid-looking request is not automatically an allowed or safe business operation.

| Concern | Question | OTM Gym example |
| --- | --- | --- |
| Input validation | Is the submitted data shaped correctly? | name is non-empty; amount is a positive decimal; email syntax is acceptable |
| Business validation | Is the requested state transition allowed? | payment does not exceed outstanding balance; inactive subscription cannot admit attendance |
| Authorization | May this actor do it? | only an approved role creates staff or adjusts a payment |
| Database constraints | Is data integrity protected for every writer? | UNIQUE email, NOT NULL fields, foreign keys, transactions |
| Utilities | Is there a generic reusable operation? | safe string trimming or a pure decimal-format helper |

## Input contracts versus middleware

`src/validators` exists as a tracked layout directory but contains only `.gitkeep`; `/api/health` receives no structured body that requires a schema. Git uses `.gitkeep` to retain the otherwise empty directory, not to indicate validator implementation. Add `validators/member.schema.js` only when the team agrees a real `POST /api/members` payload contract. It should declare rules for required name, an agreed phone representation, acceptable email syntax, types, and allowed fields. Create a `middleware/validate.js` module only when a real schema needs an Express adapter; it should execute the schema, place normalized/validated data where the controller expects it, and forward a structured `400` on failure. The schema knows the contract; middleware knows Express. Neither should query the database just to decide that an email already exists.

Illustrative—not currently created—shape:

```js
// controller receives already validated values
const member = await memberService.createMember(req.validated.body);
res.status(201).json({ data: member });
```

Business rules belong in the service because they coordinate state: an approved subscription rule, a payment’s outstanding balance, or duplicate-email handling against persisted records. Authorization belongs in authorization logic based on the verified current actor. A validator must not become a hidden service layer.

## Persistence is the final integrity boundary

Suppose two registration requests both look up `a@example.com`, see nothing, then both insert. A service pre-check improves the message but cannot guarantee uniqueness under concurrency. MySQL must enforce a UNIQUE constraint, and the service must translate its conflict error into a safe `409`. Foreign keys prevent orphan payments or subscriptions; NOT NULL protects required columns. Transactions protect multi-step operations that must succeed or fail together.

## Normalization with care

Normalize deliberately and document the API contract. Trimming accidental surrounding whitespace from names and emails may be reasonable; lowercasing the domain part of an email is safe, while treating the local part as universally case-insensitive is an assumption. Use a mature, agreed validator for email syntax and still verify uniqueness in storage. Do not “fix” phone numbers by stripping every character and guessing a country: accept an explicitly agreed canonical form (often E.164) or preserve a validated display form alongside a canonical value. Payment decimals must avoid floating-point arithmetic for persisted money; decide an integer-minor-unit or decimal strategy with the schema.

`src/utils` exists as a tracked layout directory but contains only `.gitkeep`; the scaffold has no shared generic helper yet. Git uses `.gitkeep` to retain the otherwise empty directory, not to indicate utility implementation. Add a module only when a concrete, pure helper is reused and does not belong to a feature. Appropriate utilities are a function to format a known amount for display outside core persistence or a reusable date formatter. Inappropriate utilities include `canMemberAttend()` or `createMember()`—those encode domain policy and belong in services. Avoid putting authorization checks, database calls, or Express objects in `utils`.
