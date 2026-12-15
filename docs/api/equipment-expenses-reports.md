# Equipment, expenses and reports API

This reference records the integrated backend at commit `c39b96c`. All routes require `Authorization: Bearer <access-token>`. Successful responses use `{ "data": ... }`; errors use `{ "error": { "code": "...", "message": "..." } }`. Invalid input returns 400, absent authentication 401, forbidden roles 403, missing records 404, conflicts 409, and sanitized persistence errors 500. Deletes return 204 without a body. See [authentication](authentication.md) and [business rules](../context/BUSINESS_RULES.md) for access and shared controls.

| Method | Path | Roles | Success data |
| --- | --- | --- | --- |
| GET | `/api/equipment` | Admin, Receptionist, Trainer | `equipment`, `pagination` |
| GET | `/api/equipment/:equipmentId` | Admin, Receptionist, Trainer | `equipment` |
| POST | `/api/equipment` | Admin | `equipment` (201) |
| PUT | `/api/equipment/:equipmentId` | Admin | `equipment` |
| DELETE | `/api/equipment/:equipmentId` | Admin | No body |
| GET | `/api/expense-categories` | Admin, Accountant | `categories`, `pagination` |
| POST | `/api/expense-categories` | Admin, Accountant | `category` (201) |
| PUT | `/api/expense-categories/:categoryId` | Admin, Accountant | `category` |
| DELETE | `/api/expense-categories/:categoryId` | Admin, Accountant | No body |
| GET | `/api/expenses` | Admin, Accountant | `expenses`, `summary`, `pagination` |
| GET | `/api/expenses/:expenseId` | Admin, Accountant | `expense` |
| POST | `/api/expenses` | Admin, Accountant | `expense` (201) |
| PUT | `/api/expenses/:expenseId` | Admin, Accountant | `expense` |
| DELETE | `/api/expenses/:expenseId` | Admin, Accountant | No body |
| GET | `/api/expenses/report` | Admin, Accountant | `report` |
| GET | `/api/reports/financial` | Admin, Accountant | `report` |
| GET | `/api/reports/payments` | Admin, Accountant | `payments`, `summary`, `availableMethods`, `pagination` |

PUT uses a complete body, not a partial patch. Unknown body and list/report query fields are rejected. IDs and money in responses are JSON numbers for representable values; unsafe output is rejected using existing sanitized errors. Do not silently change these wire types. Numeric range expansion requires frontend coordination.

## Equipment

Create and update require `name` (trimmed, 1–120 characters), `quantity` (integer 0–4294967295), and `conditionStatus` (`Good`, `NeedsRepair`, or `OutOfService`). Optional `lastMaintenanceOn` and `nextMaintenanceOn` use `YYYY-MM-DD`; next must not precede last. `notes` is optional, at most 2000 characters. Responses include `equipmentId`, those fields, `createdAt` and `updatedAt`.

List accepts `search` (name or notes), `condition`, `page`, and `limit`; sort is name then ID ascending. Search is limited to 100 characters. See `src/validators/equipment.validator.js` and `src/services/equipment/equipment.service.js` for exact validation and serialization.

## Expense categories and expenses

Category create/update requires `name` (1–80 characters) and accepts `status` (`Active` or `Inactive`, default `Active`, including on PUT). Category responses have `categoryId`, `name`, `status`; list and create also include `expenseCount`. Category lists accept `search`, `status`, `page`, and `limit`, sorted by name. Duplicate names and deleting a category in use return 409.

Expense create/update requires numeric `categoryId`, `expenseDate` (`YYYY-MM-DD`), positive `amount` (number or decimal string with at most 10 integer and two fractional digits), and nonempty `description` (up to 255 characters). The server assigns `recordedBy` from the authenticated user. A new or changed category must be active; an existing expense may retain an inactive category. Responses include `expenseId`, `categoryId`, `categoryName`, `recordedBy`, `expenseDate`, `amount`, `description`, `createdAt`, and `updatedAt`.

Expense list accepts `search`, `categoryId`, inclusive `from` and `to`, `page`, and `limit`; it sorts by date and ID descending. `summary.totalAmount` covers the filtered set, not just the page. The monthly endpoint accepts `month=YYYY-MM` (default current UTC month) and returns `month`, `from`, `to`, `totalIncome`, `totalExpenses`, `netProfit` and `expensesByCategory`.

## Reports and pagination

Financial and payment reports accept inclusive `from` and `to` dates, at most 366 days. The default is current UTC month to date; with only `to`, `from` is the first of its month; with only `from`, `to` is today. Financial output includes totals, counts, income breakdowns by method and type, expenses by category, and monthly totals.

Payment reports also accept `search`, `method`, `type` (`membership`, `registration`, `daily`), `status` (`pending`, `paid`, `failed`, `refunded`, `all`; default `paid`), `page`, and `limit`. Rows include payment, payer and subscription identifiers, receipt, method, type, amount, currency, status and dates. Results sort by paid/created date then ID descending; the summary covers all matching rows. `availableMethods` is not restricted by filters.

Pagination uses numeric `page`, `limit`, `total`, and `totalPages`; page defaults to 1 and limit to 10, maximum 100. Empty results have zero pages. For exact response fields and error codes, inspect the corresponding routes, validators, controllers and services. Mixed-currency totals and null paid-date treatment remain unresolved; current behavior is described in [project state](../context/PROJECT_STATE.md#deferred-findings--do-not-fix-before-final-integration-unless-explicitly-approved).
