# History & Analytics API

This reference covers `GET /api/history-analytics`, the only mounted route for this module.

## Authentication and access

Requires authentication and `REPORT_VIEW` (Admin or Accountant). Missing authentication `401`; other roles `403`. The route is not wrapped in the response sanitizer, but the history analytics validator emits safe `VALIDATION_ERROR` responses through the central handler.

## `GET /api/history-analytics`

### Query parameters

The validator accepts only the following keys; unknown keys return `400` `VALIDATION_ERROR`.

- `category`: `all` (default), `plans`, `daily_passes`, `promotions` (case-insensitive trimmed).
- `search`: optional, maximum 100 characters; lowercased substring match on log/snapshot text fields.
- `fromDate` / `from_date` and `toDate` / `to_date`: strict `YYYY-MM-DD` calendar dates. When both aliases for a field are supplied they must agree. `toDate` must not precede `fromDate`.
- `limit`: positive integer string, maximum `100`, default `100`.

### Response

Returns `200 { data }` with this structure:

```json
{
  "data": {
    "summary": {
      "changeCount": 0,
      "transactionCount": 0,
      "historicalTransactionCount": 0,
      "missingHistoricalDataCount": 0,
      "promoRedemptions": 0,
      "grossAmount": "0.00",
      "totalDiscount": "0.00",
      "netRevenue": "0.00",
      "currencySummaries": {
        "MMK": {
          "grossAmount": "0.00",
          "totalDiscount": "0.00",
          "netRevenue": "0.00"
        }
      }
    },
    "changeLogs": [],
    "salesSnapshots": [],
    "historyScope": { "sourceRowLimit": 1000, "truncated": false }
  }
}
```

### Computation rules

- Only `Payment` rows with `status: 'paid'` are included in sales snapshots. Date filters apply to `paid_at` using UTC day boundaries (`T00:00:00.000Z` to `T23:59:59.999Z`); payments with null `paid_at` and a date filter are excluded, and this null-`paid_at` reporting policy is an unresolved decision (`EQ-006`).
- Change logs are extracted from the JSON `history` arrays of membership plans, daily passes and promotions, labeled by category and `PLAN-{id}`, `PASS-{id}` or the promotion code/`PROMO-{id}`. Log dates are filtered as date-only strings.
- DECIMAL amounts are converted to integer cents with `BigInt` and returned as canonical two-decimal strings; snapshots without all required fields are counted in `missingHistoricalDataCount` and excluded from monetary totals rather than treated as zero.
- `transactionCount` is the number of matching paid-payment snapshots; `historicalTransactionCount` is those with complete base/discount/final snapshots; `promoRedemptions` counts complete snapshots with a promo code snapshot.
- `grossAmount`, `totalDiscount` and `netRevenue` are strings only when exactly one currency has complete data, otherwise `null`; `currencySummaries` always carries per-currency values. Mixed-currency summary behavior remains an owner decision (`EQ-003`).
- Category `promotions` filters snapshots to those with a promo code; other categories filter snapshots by category (`plans` or `daily_passes`) and logs by the same category.
- Each source table read is capped at `1000` rows ordered descending (`historyScope.sourceRowLimit`); `truncated` is `true` when any source list reaches exactly 1000 rows. `changeLogs` and `salesSnapshots` are sliced to `limit` after filtering and after summary calculation, so `summary` counts may exceed the returned arrays.

### Limitations

- Filters and summaries run in JavaScript over up to 1000 history-bearing plans, passes and promotions plus all matching paid payments; large datasets may be truncated for change logs without a pagination cursor.
- Timezone interpretation for date filters is UTC on payment timestamps while promotion/log effective dates are date strings; timezone boundary policy for reports/reminders remains unresolved.
- No live database verification was performed for this documentation checkpoint.
