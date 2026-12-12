# Global phase tracker

Last reconciled for cashier and Kitchen closeout: 2026-12-03 against the linked records in this checkout. Other chats and unmerged worktrees are unconfirmed; reconcile them before relying on their status.

## Current priorities and integration

- **Kitchen screen (2026-12-01):** [closed under the user-reported development walkthrough](frontend/kitchen-screen.md#user-acceptance-and-closeout--2026-12-01); independent UI and recovery checks deferred; [PR #43](https://github.com/Hijazi313/servicelane-pos/pull/43) merged.

- **Cashier frontend (2026-12-01):** [order capture](frontend/cashier-order-capture.md#user-directed-journey-closeout--2026-12-01) is closed under the reported journey walkthrough; independent UI and recovery checks are deferred. PostgreSQL pagination and large-history performance remain unverified.
- **Cashier journey (2026-12-03):** [cash shifts and cash settlement](frontend/cashier-settlement.md#user-directed-development-acceptance--2026-12-03) development increment accepted and closed under the user-directed evidence scope; source merged in [PR #45](https://github.com/Hijazi313/servicelane-pos/pull/45). Policy editing, recovery and UI evidence remain open; refund and receipt/WhatsApp journeys remain separate.
- **Identity and API performance (2026-12-01):** the user accepted the observed development speed and directed integration. [PR #41](https://github.com/Hijazi313/servicelane-pos/pull/41) merged to `main`; [identity/session behavior and verification limits](../../apps/api/src/modules/authentication/docs/features/access/spec.md#authentication-and-access--specification) remain relevant to subsequent work.
- **Frontend (2026-11-21):** initial Menu is accepted and closed under the [recorded walkthrough scope](frontend/initial-menu-setup.md#acceptance-and-closeout--2026-11-21); source was merged through [PR #29](https://github.com/Hijazi313/servicelane-pos/pull/29). [Performance](../../KNOWN-ISSUES.md#ki-01--slow-authenticated-workflows-on-the-development-database) and broader access acceptance remain open.
- **Menu drawer follow-up (2026-11-21):** [PR #36](https://github.com/Hijazi313/servicelane-pos/pull/36) improves drawer actions and responsive field layout. The user reports it works well at desktop and tablet widths and that the independent UI review is complete. Exact viewports and the evidence for full keyboard and recovery checks were not provided.
- **Menu choice grouping (2026-11-21):** The user accepted the grouping and action placement visually. Web typecheck passed on Node 24.18.1 (below the supported minimum); local browser checks covered an add-on group, discard confirmation and included-item action placement without saving. Exact review conditions, full keyboard and independent browser audit remain unverified. Contracts and recovery behavior are unchanged. Incidents: none confirmed.
- **Frontend HTTP client (2026-11-21):** shared Access and Menu transport merged in [PR #31](https://github.com/Hijazi313/servicelane-pos/pull/31). Twelve focused mocked checks and web typecheck passed; the user reported local login, Menu listing and edit working. Broader browser recovery remains unverified.
- **Menu React Query (2026-11-21):** implementation and frontend guidance merged in [PR #34](https://github.com/Hijazi313/servicelane-pos/pull/34); [scope and evidence](frontend/menu-react-query.md) retain browser recovery and performance limits.
- **Frontend foundation (2026-11-20):** the user accepted the [basic foundation](frontend/TRACKER.md). Access remains active after user-reported local login, logout, re-login and hard refresh. The [access handoff](frontend-access/phase-tracker.md#current-handoff--2026-11-20) owns the remaining checks and acceptance decision.
- **Inventory:** [IN-01](../../apps/api/src/modules/inventory/docs/features/stock-cycle/phase-tracker.md#in-01-acceptance-and-closeout--2026-12-12) is accepted and merged in [PR #50](https://github.com/Hijazi313/servicelane-pos/pull/50) under its source and offline evidence scope. The [manual frontend](frontend/inventory.md#user-acceptance-and-closeout--2026-12-12) is accepted under user-directed development limits and merged in [PR #51](https://github.com/Hijazi313/servicelane-pos/pull/51); database concurrency and recovery verification and later phases remain deferred.
- **Integration and release:** the [business/access tracker](business-access/phase-tracker.md) owns accepted scope and deferred two-installation validation. A complete trading flow, including amendments, reconnect and receipt output, remains to be accepted; before MVP release, reconcile menu, payments, shifts, stock and reports and verify recovery and repeatable isolated provisioning.

## Application overviews

- [Frontend](frontend/TRACKER.md): client work and its owning records.
- [Backend](backend/TRACKER.md): backend work and its owning records.

Feature trackers own progress, evidence, authorization and handoffs. The coordinator reconciles affected summaries at meaningful checkpoints; an overview is not live cross-branch state.

## Active work branches

The frontend foundation/access PR was integrated at `edf58d9`. Remote `main` was verified at `e32c065` for this work; PR #38 merged order listing.

| Workstream | Branch | Checkout / owner | Base | Publication | Owning tracker |
| --- | --- | --- | --- | --- | --- |
| IN-02 integration | `codex/in-02-consumption-merge` | Isolated merge checkout / coordinator | `main` | Local; publication authorized | [Stock cycle](../../apps/api/src/modules/inventory/docs/features/stock-cycle/phase-tracker.md#in-02-implementation-start--2026-12-13) |

## Historical records

The [pre-cleanup snapshot](tracker-history-2026-11-01.md) preserves dated activity, previous current-focus details, the roadmap and their original links. The snapshot is frozen: do not append routine updates; correct archival errors explicitly. Historical entries are not current status; follow their links to owning records and evidence.
