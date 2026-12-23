# Baka — Integration Handover

Updated: 23 December 2026

## Changes

- Connected membership, daily-pass, promotion and payment APIs to the frontend.
- Corrected registration fees, pricing and payment validation.
- Fixed daily-pass creation, editing, announcement and duplicate-tier handling.
- Added missing promotion and payment field validation.
- Corrected subscription renewal dates and renewal history.
- Fixed plan-switching status and payment integrity.
- Aligned member statuses with the database schema.

The original implementation and business logic were preserved wherever possible.

## Verified

- Full, partial and zero-payment registration.
- Outstanding registration balance settlement.
- Daily-pass creation, editing, purchase and receipt.
- Early membership renewal and continued gym access.
- Membership plan switching.

## Remaining decisions

- In-place renewal versus creating a new subscription.
- Multiple installment payments and partial-renewal settlement.
- Subscription overlap and promotion discount policies.
- Settlement description length and repeated suffixes.
- Daily-pass check-in compatibility with the database schema.

Do not change these business rules without team agreement.