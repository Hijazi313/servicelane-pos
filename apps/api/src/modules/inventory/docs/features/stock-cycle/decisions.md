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
| Recipe mapping details? | Define selection identities and actionable feedback under the confirmed missing-recipe rule below. |
| Other base units or fractional individual items? | Outside the approved initial unit set; revisit only when a restaurant workflow establishes a need. |

## IN-02 planning proposals — 2026-12-12

These recommendations are open for user review unless marked confirmed; they do not otherwise change IN-D01–03.

| Decision | Recommendation and consequence |
| --- | --- |
| Event and binding | Support dispatch and queued → preparing; bind the selected business rule when Orders captures an order, so a setting change applies only to new orders. Choose the initial default explicitly. Define treatment of orders already captured without a saved rule before implementation. |
| Recipe gaps | **Confirmed by user, 2026-12-12:** Require a recipe or explicit untracked selection; block dispatch with actionable feedback if missing. This requires setup before service. Detailed mapping and feedback remain to be designed. |
| Snapshot | Resolve from captured order composition once at dispatch, in one consistent view; preserve that snapshot for either event and for retries. |
| Cancellation | Deliver as a separately specified dependent increment before claiming the trading workflow complete; preserve IN-D02, serialize against preparation, and explicitly handle printed-ticket confirmation. Decide the owner and financial interaction with the cancellation design. |
| Purchasing | Continue manual receipts in this phase. PO/GRN discovery can proceed independently; supplier, ordering and delivery needs decide its later scope. |
