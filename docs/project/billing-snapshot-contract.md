# Billing snapshot and locking contract

Subscription and Payment creation services own the snapshot fields defined in their original table-creation migrations. They must write the selected plan, promotion and payable values in the same managed transaction that creates the business record. Decimal values are canonical strings with two decimal places; JavaScript `Number` must not be used for billing arithmetic.

Migration consolidation affects fresh databases only. A database that already recorded the prior additive migrations will not receive these columns again from the consolidated create-table migrations; do not edit `SequelizeMeta` or reset that database. Reconcile such a database through an approved, separately versioned migration or controlled schema comparison.

Before creating a subscription, lock the selected Membership Plan and (when supplied) Promotion rows with `FOR UPDATE`, revalidate their active/effective state, calculate the benefit, and persist every Subscription snapshot. Before creating a payment, lock its Subscription or Daily Pass and any redeemed Promotion, revalidate usage limits and status, and persist every Payment snapshot. The creating service must retain the transaction handle on every read and write, commit only after all snapshots and references have been persisted, and roll back on any error.

The Membership Plan service rejects changes to a referenced plan's price, legacy registration fee, duration, or currency. Existing records deliberately remain NULL where historical values are unknown. Analytics must expose that absence as missing historical data, never as zero or a reconstructed current price.

## Global registration fee

The global registration fee is stored in the singleton `membership_settings` row. Admins can read and update it through `GET /api/membership-settings` and `PUT /api/membership-settings`; Receptionists can read it so the member-registration form can display the fee. Only Admins can update it. Supply `registration_fee` as a non-negative decimal string with at most two fractional digits. A new setting returns `{ "registration_fee": 30000 }`; fresh databases seed the setting to `30000.00`.

New member registration reads the setting in its transaction and uses it instead of the selected plan's legacy `registration_fee` or any fee supplied by the client. The applied fee is stored in the subscription snapshot or, for partial payments, in `pending_registration_data.registration_fee_snapshot`; later setting changes must not alter an existing registration. Plan changes and renewals use a registration fee of zero.
