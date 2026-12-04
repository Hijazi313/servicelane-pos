# Stock cycle — specification

Owning module: [Inventory](../../README.md). Status: proposed; agreed boundaries and open choices are in [decisions](decisions.md). Progress: [phase tracker](phase-tracker.md).

## Outcome and scope

An operator records stock received and used, while a restaurant's configured Kitchen event deducts the quantities associated with its sales. The balance and movement history explain how quantities changed. This is a proposed first cycle, not an implemented capability or approved release scope.

| ID | Requirement | Priority | Why / acceptance |
| --- | --- | --- | --- |
| IN-R01 | Record branch stock, units, opening quantity, receipts, waste and count adjustments with history. | Proposed product P0 | Staff cannot explain balances from a freely edited quantity; see IN-AC01. |
| IN-R02 | Connect items, sizes, add-ons and ready-to-sell products to stock consumption. | Proposed product P0 | User requires manual and automatic cycle; see IN-AC02–03. |
| IN-R03 | Deduct whole orders at a supported business-selected Kitchen event; preserve history and prevent duplicate deductions. | Proposed product P0 | Sales must affect stock without retries deducting twice; see IN-AC02–04. |
| IN-R04 | Warn on insufficient recorded stock and permit negative balances; make actual unavailability separately manageable. | Proposed product P0 | User chose continuity of service; see IN-AC05. |
| IN-R05 | Apply the agreed cancellation rule according to deduction and preparation state. | Proposed product P0 | A cancellation must not silently restore used ingredients; see IN-AC06. |

Per-dish timing, partial preparation and complex batch production are deferred pending demonstrated need. Purchase orders, valuation, transfers and serial asset tracking are outside this first proposal. Their priority for MVP is not determined.

## Rules, ownership and dependencies

Inventory owns movements and branch balances. Menu owns saleable definitions; Orders owns captured orders; Kitchen owns dispatch and preparation state. Integration uses public interfaces and a documented transaction boundary rather than foreign table writes. Business and branch scope and existing authorization must be respected. [Kitchen](../../../../kitchen/docs/capabilities.md) currently supports whole-ticket dispatch and queued → preparing → ready, not cancellation or printing. Printing is a separate outcome: a generated ticket is not proof of physical delivery or chef acceptance.

The agreed history, transaction and event constraints are in [IN-D01](decisions.md#in-d01--manual-and-automatic-consumption); cancellation behavior is in [IN-D02](decisions.md#in-d02--cancellation-and-stock). The proposed dispatch-time recipe capture is in [IN-D03](decisions.md#in-d03--recipe-quantities-for-dispatched-orders). Planned contracts, error behavior, count concurrency and cancellation integration are not yet specified. Applicable legal requirements are not established; do not treat audit history as proof of compliance.

## Acceptance examples

These are proposed, not passed. Verification requires appropriate focused automated checks and a user-reviewed synthetic workflow; persistence and device evidence need separate authorization.

| ID | Requirement | Scenario | Expected result |
| --- | --- | --- | --- |
| IN-AC01 | IN-R01 | Open 10 kg chicken, receive 5 kg, record 1 kg waste. | 14 kg remains; each movement is traceable. Count adjustment preserves prior history. |
| IN-AC02 | IN-R02, IN-R03 | Two burgers use 150 g chicken and one bun each; one has cheese. | At the selected event deduct 300 g chicken, two buns and one configured cheese portion. |
| IN-AC03 | IN-R02, IN-R03 | Large fries and a bottled drink; alternatively two combos with selected components. | Deduct the size recipe and one bottle; multiply combo components once per combo, without double counting. |
| IN-AC04 | IN-R03 | Retry an order event after a lost response. | One deduction; movements and balance remain consistent. |
| IN-AC05 | IN-R04 | An order needs more than recorded available stock. | Warn, permit the agreed negative balance and keep item unavailability separate. |
| IN-AC06 | IN-R05 | Cancel before deduction, after deduction before preparation, and after preparation starts. For a printed ticket without tablet confirmation, staff select whether preparation started. | Respectively create no movement, create a linked reversal, or retain the deduction and record waste separately if discarded. |
| IN-AC07 | IN-R02, IN-R03 | Dispatch an order with a 150 g recipe, update it to 180 g, then start preparation under the preparation-start policy; retry dispatch. | The original order uses 150 g exactly once; a subsequently dispatched order uses 180 g. |

## Manual stock phase — proposed

**Staff workflow:** create a tracked item with its base unit, record its opening stock, receive stock, record waste or an adjustment, count it, and inspect its balance and movement history. This establishes the stock records that recipes and automatic deductions need; until later integration, sales will not reduce them automatically.

| ID | Proposed observable outcome | Why needed |
| --- | --- | --- |
| IN-M01 | A business creates a stock item and base unit; balances and movements are scoped to the active branch. | Staff need to identify and measure what is held without mixing branches. |
| IN-M02 | Opening stock, receipt, waste and adjustment create attributed movements; reading the balance reflects those movements. | A balance must be explainable rather than silently overwritten. |
| IN-M03 | A physical count records a correction and preserves prior movements. If stock changes after the count was read, staff refresh and confirm the count again. | A stale count must not silently erase intervening work. |
| IN-M04 | Retrying an uncertain submitted movement records it once; simultaneous movements retain both results. Invalid quantities fail without a partial movement or balance change. | Staff need safe retry and consistent quantities during normal service. |

Proposed simplifications: record quantities in a configured base unit with decimal-safe arithmetic; use a reason for waste and adjustment. Purchase-unit conversion, supplier records and inventory valuation require separate discovery if needed; staff can initially enter received quantity in the base unit. Specify allowed units, decimal limits, sign conventions and access rules before contracts or source work. These examples are not passed tests or authorization to implement.

## Open decisions

See [decisions](decisions.md#open-decisions). Cancellation integration, event semantics and missing recipe behavior require further design before dependent implementation. Current Menu limitations include no repeated extras, size-specific extras or combo-local extras; reassess only if a confirmed workflow requires them.
