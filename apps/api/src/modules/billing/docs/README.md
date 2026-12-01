# Billing and Payments

Status: BP-00 accepted; BP-01 and BP-02 accepted/closed by the user on 2026-10-27 under the recorded backend development scope and limitations. Owner: primary agent.

## Outcome and boundaries

Accepted **BP-01: settle one captured takeaway order in full with cash and read back its immutable bill/payment record**. This is a bounded backend development increment, not a complete trading flow or restaurant release. A payable bill is meaningful only after explicit approval of the fiscal policy; Orders' merchandise total is not silently promoted to payable.

Billing owns bill-time monetary/fiscal snapshots, settlement identity and cash-payment attribution. Orders retains captured merchandise history; Kitchen retains preparation only. Reuse existing Business configuration and Authentication authorization. No provider integration, new permission framework, accounting engine or cashier-shift dependency is justified for this technical slice.

Public source capabilities: [capability index](capabilities.md). BillingModule composes five Billing and two Business display routes and is imported by AppModule. Operational release remains separate.

## Scope and phases

The [specification](features/settlement/spec.md) defines phase P0 and observable acceptance. The [decisions](features/settlement/decisions.md) record owner-approved development recommendations and the approved sample-development choice and revised multiple-rule design. The [phase tracker](features/settlement/phase-tracker.md) owns authorization, evidence and handoff.

| Phase | Outcome | Status / exit |
| --- | --- | --- |
| BP-00 | Agree smallest scope, money/fiscal/receipt/correction decisions and complete concrete contracts | Accepted by user on 2026-10-26; sample development approved |
| BP-01 | Implement approved full-cash settlement/readback, narrow Orders/Business projections, admin settings and migration source | Accepted/closed 2026-10-27; focused source/offline evidence with bounded persistence supplied by BP-02 |
| BP-02 | Prove atomic persistence, duplicate handling and fresh-process readback on a reserved disposable target | B01–B07 and owned cleanup passed on one disposable target; 0006/seven history entries retained, twenty tables empty. Accepted/closed 2026-10-27 under recorded limitations; run permission consumed |

No phase is activated by this table. Operational corrections/refunds, fiscal output, collection/completion and complete trading-flow/recovery acceptance remain release prerequisites needing their own scope, not automatic BP-02 work.

The [later cashier journey direction](features/settlement/decisions.md#subsequent-cashier-journey-direction--2026-12-01) records the proposed cash frontend and separate refund and receipt/WhatsApp journeys. Revisit refunds and fiscal output when planning live billing; see the [frontend roadmap](../../../../../../docs/planning/frontend/TRACKER.md#cashier-journey-decisions--2026-12-01) for sequencing and open dependencies.

Settings/defaults, up to eight taxes/eight fixed-or-percentage per-order charges, explicit optional selection, seven HTTP contracts and limits are defined in the [specification](features/settlement/spec.md#bp-00-settings-and-defaults--2026-10-26). Administrator policy configuration and narrow Business display edits are authorized source additions; activation remains excluded.

## P1 for this increment

- Card/provider integration, external-terminal recording, mobile wallets, split/partial/mixed tenders and credit: cash alone can demonstrate one settlement; external outcomes add uncertainty/reconciliation contracts.
- Discounts, tips, bill splitting/merging and promotions: no accepted requirement for this slice; each changes payable semantics.
- Bill/payment search, reports, shift reconciliation, cash drawer control, accounting export and generic ledgers: known order ID and one detail read suffice for development proof. Shifts remain a later module.
- Browser checkout, receipt layout/printing/bridge, reprints and live updates: backend readback is sufficient here; actual physical output requires its own acceptance.

These are phase P1, not declarations that they are unnecessary for the product. Mandatory applicable fiscal behavior and essential corrections cannot be deferred from affected operational release merely by calling them P1.
