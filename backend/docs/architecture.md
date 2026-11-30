# Architecture: MVC with a Service Layer

## Why this shape

MVC separates interface concerns from application work. In this API, routes select an endpoint, controllers translate HTTP to an application call, services contain workflows and rules, and future models represent persistence. The added Service Layer matters because “create a member” is more than an Express response: it may check duplicate records, choose a transaction, create related records, and enforce subscription policy.

Keeping controllers thin means the same member service can later be used by an import job or an administrative script. Keeping services independent from `req` and `res` makes them straightforward to unit-test. For five developers, these boundaries reduce merge conflicts and make code ownership legible without requiring microservices or a heavy dependency-injection framework.

## Current scaffold versus future layers

The current health-check scaffold implements `routes`, `controllers`, `middleware`, and `config` because those are required to expose and safely run a real HTTP endpoint. It also implements `app.js`, `server.js`, and an integration test. `src/services`, `src/models`, `src/validators`, and `src/utils` are present as agreed layout directories, but they contain only `.gitkeep` files and no implementation modules. The health endpoint has no workflow, approved Sequelize schema, endpoint-specific input schema, or reusable generic helper that would require a module in those folders.

Git does not preserve an empty directory by itself. `.gitkeep` is a conventional marker file that preserves the directory in version control; it is not an implementation of the layer and must not be treated as one.

Add the first real module to an existing directory only when it is needed:

| Directory | Responsibility and module trigger | OTM Gym example |
| --- | --- | --- |
| `services/` | Business policy, orchestration, transactions, and persistence coordination; add a module when an operation needs those responsibilities. | `payment.service.js` ensures a submitted payment does not exceed the subscription balance. |
| `models/` | Approved Sequelize entity mappings and associations; add a module after schema approval. | A `Subscription` model with approved relations to Member and MembershipPlan. |
| `validators/` | Reusable request-input schemas; add a module when a route has an agreed input contract. | A member-create schema that checks required fields and agreed field formats. |
| `utils/` | Small, pure, domain-independent helpers; add a module only for a genuinely shared helper. | A reusable date-formatting helper; not `canMemberAttend()`. |

This timing avoids speculative implementation. A controller or route may be introduced before a service only when, like the health endpoint, it has no business workflow to coordinate. Once a Member workflow needs rules or a database transaction, add its service module in the same change rather than placing that work in the controller.

```mermaid
flowchart LR
  R[Routes] --> M[HTTP middleware]
  M --> C[Controllers]
  C --> S[Services]
  S --> D[Sequelize models / repositories\nplanned]
  D --> DB[(MySQL 8.4\nplanned)]
  C --> E[HTTP response]
  M --> EH[Central error handler]
  C --> EH
  S --> EH
```

The direction is inward: routes may call controllers; controllers may call services; services may use models; models interact with the database. A model must not call a controller, and a service must not send an HTTP response. Error middleware is an HTTP boundary concern; services signal failure by throwing meaningful errors rather than formatting Express responses.

## Responsibilities and guardrails

| Area | Owns | Must not own |
| --- | --- | --- |
| Routes | verb/path registration and middleware order | rules, queries, response formatting |
| Controllers | request extraction, service call, status/body | direct ORM calls or workflow decisions |
| Services | workflows, policies, transactions, persistence coordination | `req`, `res`, or Express routing |
| Models | Sequelize entity mapping and associations | HTTP or authorization decisions |
| Middleware | reusable HTTP cross-cutting work | feature-specific workflows |
| Validators | request-shape contracts | database-dependent policy as the sole protection |
| Config | validated runtime settings | business policy |
| Utils | small generic helpers | disguised domain workflows |

Correct: `member.controller.js` obtains validated fields, calls `memberService.createMember(fields)`, and returns `201`. `member.service.js` checks persisted state and creates a member in a transaction. Incorrect: a route calls `Member.create`, or a controller decides whether an inactive subscription permits attendance.

Avoid accidental boundary leaks by asking: “Could this code run without Express?” If yes, it probably belongs in a service, model, or utility. “Does this rule require the current actor?” It belongs in authorization middleware or a service policy, not an input-format validator. “Does it define a field’s syntax?” It belongs in a validator.

## Future Sequelize and MySQL

After data design is approved, Sequelize model files will map tables such as Member, MembershipPlan, Subscription, Payment, and Attendance and define associations. Configuration will create a MySQL connection from environment values. Services will use models and transactions for multi-record changes; migrations will be coordinated and versioned. Database constraints remain essential even when a service performs a pre-check, because concurrent requests can race.

Authentication and RBAC are planned boundaries, not current features. Future authentication middleware will establish a verified identity; authorization middleware will enforce permissions before a controller runs. Services should still protect sensitive workflow invariants when an operation can be invoked outside an HTTP request.

## Design principles and trade-offs

This is separation of concerns: each layer has one reason to change. DRY means sharing actual common behavior, not prematurely making a generic abstraction. SOLID is applied pragmatically: services have focused responsibilities, callers depend on small module interfaces, and new features can be added without rewriting unrelated routes.

A feature-based modular architecture (for example, `members/routes`, `members/service`, `members/model`) can improve locality as a codebase becomes large. The traditional layered layout is selected now because the team is learning shared conventions and the initial modules are small. If feature growth makes cross-folder navigation costly, we can revisit it deliberately; do not mix both layouts arbitrarily.
