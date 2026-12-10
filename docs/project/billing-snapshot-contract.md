# Billing snapshot and locking contract

Subscription and Payment creation services own the snapshot fields defined in their original table-creation migrations. They must write the selected plan, promotion and payable values in the same managed transaction that creates the business record. Decimal values are canonical strings with two decimal places; JavaScript `Number` must not be used for billing arithmetic.

Migration consolidation affects fresh databases only. A database that already recorded the prior additive migrations will not receive these columns again from the consolidated create-table migrations; do not edit `SequelizeMeta` or reset that database. Reconcile such a database through an approved, separately versioned migration or controlled schema comparison.

Before creating a subscription, lock the selected Membership Plan and (when supplied) Promotion rows with `FOR UPDATE`, revalidate their active/effective state, calculate the benefit, and persist every Subscription snapshot. Before creating a payment, lock its Subscription or Daily Pass and any redeemed Promotion, revalidate usage limits and status, and persist every Payment snapshot. The creating service must retain the transaction handle on every read and write, commit only after all snapshots and references have been persisted, and roll back on any error.

Changing a referenced Membership Plan's price, registration fee, duration, or currency is prohibited until Subscription creation reliably writes these snapshots. Existing records deliberately remain NULL where historical values are unknown. Analytics must expose that absence as missing historical data, never as zero or a reconstructed current price.
