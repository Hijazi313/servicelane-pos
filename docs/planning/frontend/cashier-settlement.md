# Cashier shifts and cash settlement

Status: **active development**. On 2026-12-01 the user authorized the agreed cashier journey end to end: drawer setup and opening, full cash settlement with tendered and change displayed, cash movements, and close with reconciliation. This is development scope; no real fiscal policy, operational release or deployment is approved. [Earlier decisions and future journeys](TRACKER.md#cashier-journey-decisions--2026-12-01).

## Staff task and intended behavior

A cashier selects a configured drawer, counts the opening float, opens a saved order, reviews the server-calculated payable and configured optional charges, enters cash received, gives the displayed change and confirms the cash payment. During the shift they can record cash in or out with a reason, then count and close the drawer and explain a difference. The bill and drawer attribution remain server-authoritative; tendered and change are display-only unless a later contract change is agreed. Setup must not silently install tax rules or infer fiscal obligations. Staff can create a drawer; billing policy must be explicitly configured with approved development values before assessment.

## Acceptance and recovery

- Show current drawer state and offer creation, opening, cash movements and closing using the existing scoped contracts. Display the currency and use exact minor-unit arithmetic; obtain currency/scale from validated server context. Refresh revisions and require reconfirmation after conflicts. A handover blocks money-changing operations.
- From a saved order, distinguish an existing bill from an unpaid order, show the server assessment and its charges/taxes, allow configured optional charges, and require enough cash received. Confirm only the assessed positive full cash amount against the open session. Show that tender and change are not stored.
- Keep each original request and retry key through uncertain outcomes; retry exactly the same request or reconcile via the documented readback. Do not allow another potentially duplicate action while the result is unresolved. Surface policy, authorization, validation and unavailable states. Do not infer that a timeout means failure.
- Verify relevant response validation, money calculation, exact retry and conflict behavior with focused checks. Check a realistic cashier task, error recovery and keyboard/focus in a safe browser target; independent UI review and real device, PostgreSQL and operational recovery evidence remain separate when unavailable.

## Dependencies and exclusions

[Cashier Shifts integration](../../../apps/api/src/modules/cashier-shifts/docs/features/drawer-sessions/frontend-integration.md) and [Billing contract](../../../apps/api/src/modules/billing/docs/features/settlement/spec.md#cs-01-settlement-admission-migration) own actual route and retry behavior. No refunds, card payments, printing, WhatsApp, fiscal invoice, offline sales or live-use claim is included. Fiscal policy, receipt and correction requirements remain release prerequisites. Existing role admission is identity-only except for retained drawer custody rules; server authorization is authoritative.

## Current handoff

The source contracts have been inspected but the screens and integration are not implemented. The current open-session response does not expose expected cash; close returns the expected amount and variance only after closing. The proposed pre-close comparison therefore needs a compatible server contract design and verification, including revision changes and historical retry responses. Policy setup and uncertain write recovery also need implementation. No database, browser, device or runtime verification has been performed for this journey. Continue with the contract and implementation, then focused checks and the required UI review; no readiness or acceptance is claimed. Incidents: none confirmed.
