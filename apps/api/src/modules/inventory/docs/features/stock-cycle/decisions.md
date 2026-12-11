# Stock cycle — decisions

## IN-D01 — Manual and automatic consumption

- Status: confirmed, 2026-12-04, by user discussion.
- Support manual quantity movements and recipe-driven consumption for items, sizes and add-ons, with direct links for ready-to-sell products. Whole-order deduction is the initial scope. Detailed delivery phases remain open.
- A business selects from a small supported set of deduction events. Dispatch to Kitchen and preparation start are initial proposed choices; exact semantics and default remain open. Arbitrary event configuration is not planned.
- A changed setting applies to new orders only. Existing orders retain the selected rule and the recipe quantities used in movements. This protects audit history; legal applicability is unverified.
- Concurrent movements and balance updates belong in one database transaction; a unique reference to the order event prevents duplicate deduction on retry. Its granularity for future partial actions remains to be designed.
- Allow negative recorded stock with a clear warning; separately provide a means to mark genuinely unavailable items unavailable. Interaction and delivery phase remain open.

The simpler manual-only approach was considered, but the user requires automatic consumption to complete the cycle. Complex per-dish timing, partial preparation and batch production are deferred. See [specification](spec.md) and [phase tracker](phase-tracker.md).

## IN-D02 — Cancellation and stock

- Status: confirmed by user, 2026-12-04. The initial rule applies to a whole order.
- Before deduction, cancellation creates no stock movement. After deduction but before preparation starts, return the deducted quantities through a linked reversal. Once preparation has started, retain the deduction; staff record waste separately if food is discarded.
- In the printed-ticket workflow without tablet confirmation, staff choose whether preparation has started when cancelling. Printing does not itself establish preparation state. The system must not assume it did.
- Cancellation and printing are not implemented in the current Kitchen increment. Exact cancellation ownership, authorization, conflict handling and integration contracts remain to be designed before implementation; financial refunds remain separate.

## IN-D03 — Recipe quantities for dispatched orders

- Status: proposed technical design, 2026-12-04, following the user's instruction that a dispatched order is immutable. The administrator configures ingredient quantities during setup; staff do not enter them per order.
- At the first successful Kitchen dispatch, capture the resolved ingredient quantities for the whole order from one consistent recipe view, including the selected sizes and add-ons. Deduction uses these captured quantities at the business-selected event. A retry reuses the original captured quantities, even after recipes change.
- The existing order and Kitchen preparation snapshots remain immutable; an order change requires a separately designed path. Inventory owns the consumption snapshot and movement records; cross-module atomicity and missing recipe handling require detailed design. No existing recipe snapshot capability is claimed.
- This is an engineering consequence of stable order history, not a verified legal requirement. Whether a setting is bound at order capture or another point before dispatch still needs an explicit technical rule consistent with IN-D01.

## IN-D04 — Purchase packages

- Status: user requested coverage of dozens, cases and containers and approved the IN-01 specification on 2026-12-11.
- Use item-specific reusable package labels and exact base-unit factors. Staff receive whole packages or enter a base-unit quantity; balances and future recipe consumption stay in the base unit. The receipt preserves the package details used at the time.
- Separate definitions cover different package sizes. Loose and packaged amounts are separate receipts. Supplier records, purchase orders and package editing are outside this increment.

## Open decisions

| Question | Effect / next action |
| --- | --- |
| Cancellation implementation and concurrent preparation start? | Define ownership, staff confirmation and conflict behavior consistent with IN-D02. |
| Exact event semantics, default and setting-binding point? | Verify Kitchen event semantics and apply a changed setting only to new orders. |
| Missing recipe or intentionally untracked sale item? | Define visible outcome without inventing stock usage. |
| Other base units or fractional individual items? | Outside the approved initial unit set; revisit only when a restaurant workflow establishes a need. |
