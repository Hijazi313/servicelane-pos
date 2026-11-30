# Global phase tracker

Last reconciled: 2026-11-01 against the linked records in this checkout. Other chats and unmerged worktrees are unconfirmed; reconcile them before relying on their status.

## Current priorities and integration

- **Cashier frontend (2026-11-21):** [order capture and saved-order browsing](frontend/cashier-order-capture.md) are implemented in source and under redesign review. User acceptance and independent UI readiness remain pending; PostgreSQL pagination and large-history performance remain unverified.
- **Frontend (2026-11-21):** initial Menu is accepted and closed under the [recorded walkthrough scope](frontend/initial-menu-setup.md#acceptance-and-closeout--2026-11-21); source was merged through [PR #29](https://github.com/Hijazi313/servicelane-pos/pull/29). [Performance](../../KNOWN-ISSUES.md#ki-01--slow-authenticated-workflows-on-the-development-database) and broader access acceptance remain open.
- **Menu drawer follow-up (2026-11-21):** [PR #36](https://github.com/Hijazi313/servicelane-pos/pull/36) improves drawer actions and responsive field layout. The user reports it works well at desktop and tablet widths and that the independent UI review is complete. Exact viewports and the evidence for full keyboard and recovery checks were not provided.
- **Menu choice grouping (2026-11-21):** The user accepted the grouping and action placement visually. Web typecheck passed on Node 24.18.1 (below the supported minimum); local browser checks covered an add-on group, discard confirmation and included-item action placement without saving. Exact review conditions, full keyboard and independent browser audit remain unverified. Contracts and recovery behavior are unchanged. Incidents: none confirmed.
- **Frontend HTTP client (2026-11-21):** shared Access and Menu transport merged in [PR #31](https://github.com/Hijazi313/servicelane-pos/pull/31). Twelve focused mocked checks and web typecheck passed; the user reported local login, Menu listing and edit working. Broader browser recovery remains unverified.
- **Menu React Query (2026-11-21):** implementation and frontend guidance merged in [PR #34](https://github.com/Hijazi313/servicelane-pos/pull/34); [scope and evidence](frontend/menu-react-query.md) retain browser recovery and performance limits.
- **Frontend foundation (2026-11-20):** the user accepted the [basic foundation](frontend/TRACKER.md). Access remains active after user-reported local login, logout, re-login and hard refresh. The [access handoff](frontend-access/phase-tracker.md#current-handoff--2026-11-20) owns the remaining checks and acceptance decision.
- **Inventory:** [discovery](inventory/discovery.md) is proposed; implementation is not activated.
- **Integration and release:** the [business/access tracker](business-access/phase-tracker.md) owns accepted scope and deferred two-installation validation. A complete trading flow, including amendments, reconnect and receipt output, remains to be accepted; before MVP release, reconcile menu, payments, shifts, stock and reports and verify recovery and repeatable isolated provisioning.

## Application overviews

- [Frontend](frontend/TRACKER.md): client work and its owning records.
- [Backend](backend/TRACKER.md): backend work and its owning records.

Feature trackers own progress, evidence, authorization and handoffs. The coordinator reconciles affected summaries at meaningful checkpoints; an overview is not live cross-branch state.

## Active work branches

The frontend foundation/access PR was integrated at `edf58d9`. Remote `main` was verified at `e32c065` for this work; PR #38 merged order listing.

| Work | Branch and checkout | Owner | Base and publication | Handoff |
| --- | --- | --- | --- | --- |
| Cashier order capture | Source on `main`; no active checkout assignment | Unassigned | Review and user acceptance remain pending | [Cashier capture](frontend/cashier-order-capture.md) |
| Saved-orders access optimization | `codex/orders-single-auth`, `/Users/macbookpro/Documents/personal/restaurant-pos-custom` | Primary agent | Local commits on `main` at `992822f`; publication unauthorized | [Order listing](../../apps/api/src/modules/orders/docs/features/capture/order-list.md#single-access-check--2026-12-01) |
| Business session inactivity setting | `codex/orders-single-auth`, same checkout | Primary agent | Local work alongside access optimization; migration 0008 applied on the configured database to restore session checks; publication unauthorized | [Access specification](../../apps/api/src/modules/authentication/docs/features/access/spec.md#business-session-inactivity-setting--2026-12-01) |
| API read access optimization | `codex/menu-performance-investigation`, same checkout | Primary agent | Branched from local `codex/orders-single-auth`; local only, publication unauthorized | [KI-01 measurements, read changes and remaining work](../../KNOWN-ISSUES.md#ki-01--slow-authenticated-workflows-on-the-development-database) |

## Historical records

The [pre-cleanup snapshot](tracker-history-2026-11-01.md) preserves dated activity, previous current-focus details, the roadmap and their original links. The snapshot is frozen: do not append routine updates; correct archival errors explicitly. Historical entries are not current status; follow their links to owning records and evidence.
