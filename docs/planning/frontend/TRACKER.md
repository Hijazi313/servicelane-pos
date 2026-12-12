# Frontend overview

Last reconciled for cashier and Kitchen closeout: 2026-12-03, against the linked records in this checkout. Other chats and worktrees are not verified; assignments there are unconfirmed.

| Work | Status and material limits | Owning detail |
| --- | --- | --- |
| Access | Active, pending user acceptance. The user reports local HTTPS login, logout, re-login and hard refresh. Cookie attributes and signed-out routing remain open. | [Access phase tracker](../frontend-access/phase-tracker.md) |
| Foundation | Complete. On 2026-11-20 the user accepted the basic React, TypeScript and Vite workspace, visible entry point and dev/build commands. The recorded strict typecheck, build and local HTTP page response cover this increment. Access acceptance, representative device rendering and production release are separate. | [Web setup](../../../apps/web/README.md) / [recorded foundation evidence](../tracker-history-2026-11-01.md#current-focus) |
| Design and theme | Visual direction accepted in general; design decisions and representative browser/device verification remain pending. | [Design baseline](../../design/frontend-design-baseline.md) / [web setup](../../../apps/web/README.md) |
| Kitchen preparation | Closed under the user-reported development walkthrough; independent UI and recovery checks deferred; [PR #43](https://github.com/Hijazi313/servicelane-pos/pull/43) merged. | [Scope and evidence](kitchen-screen.md) |
| Cashier order capture | Closed under the user-reported journey walkthrough; independent UI and recovery checks deferred. List pagination and large-history performance remain unverified. | [Scope and evidence](cashier-order-capture.md) |
| Inventory | Manual frontend accepted and closed under user-directed development scope; independent UI measurements and database concurrency and recovery remain deferred. | [Inventory frontend](inventory.md) |

## Proposed workflow roadmap

This sequence starts with the prerequisites for a fresh installation and follows the staff workflow. It is a planning recommendation; each workflow needs discovery, agreed behavior and verified contract availability before implementation. Independent work can proceed in parallel where dependencies permit.

| Order | Workflow | Proposed outcome / dependency |
| --- | --- | --- |
| 1 | Access and application foundation | The basic foundation is complete. Resolve the remaining [access checks and acceptance](../frontend-access/phase-tracker.md); administrator access is needed for catalogue maintenance. |
| 2 | Initial menu setup | [Initial Menu setup](initial-menu-setup.md#acceptance-and-closeout--2026-11-21) is accepted and closed under the user-reported walkthrough scope. Broader UI/recovery verification and image upload are deferred; [performance remains open](../../../KNOWN-ISSUES.md#ki-01--slow-authenticated-workflows-on-the-development-database). |
| 3 | Cashier: menu selection and order capture | Implement the [approved first slice](cashier-order-capture.md) using the configured catalogue and [Orders capabilities](../../../apps/api/src/modules/orders/docs/capabilities.md). |
| 4 | Kitchen preparation | Scope staff access to preparation queues and status changes using the [Kitchen plan](../../../apps/api/src/modules/kitchen/docs/README.md); coordinate the captured order-to-kitchen journey. |
| 5 | Cashier shifts, billing and payment | [Cashier shift and settlement](cashier-settlement.md#user-directed-development-acceptance--2026-12-03) development increment accepted and closed under the user-directed evidence scope; policy editing, recovery and UI evidence remain open. Receipt and refund journeys remain separate. |
| 6 | Inventory | [Manual stock frontend accepted and closed](inventory.md); later automation and purchasing remain proposed. |
| 7 | Reports | Identify audiences, reporting needs and available data before defining screens or contracts. |

The later order is provisional and must be checked against actual operational dependencies during scoping. Menu maintenance beyond the initial catalogue belongs in its own agreed scope. A complete trading flow, printing, reconnect and operational recovery require separate integration evidence.

### Cashier journey decisions — 2026-12-01

The user confirmed a cash-only development slice with an on-screen payment confirmation, cash tendered and change shown, and cash-in/out with a reason. Open and close the drawer as part of the journey. Define the screen behavior, current contract fit and recovery before implementation; showing change does not by itself decide whether tender and change must be persisted. Existing settlement records exact receipt and does not record either amount.

Refunds need a separate future journey or phase, with their effects across payment history, cash reconciliation and fiscal corrections assessed together. They remain a prerequisite for real operation, not part of this first slice. The user also wants printing and customer invoice delivery via WhatsApp planned as a separate phase; assess any genuinely simple work for the current slice against the agreed scope and dependencies, without assuming printer integration, messaging delivery or a legally valid invoice already exists. Receipt content, fiscal requirements, customer contact handling and delivery mechanism remain to be determined before affected use.

Next, scope the cash shift and settlement journey against the existing contracts. When planning a complete trading flow or live billing, bring the separate refund and receipt/delivery journeys forward for prioritization; both need their own discovery and decisions before implementation. Confirm applicable fiscal receipt requirements before deciding when receipt work must be delivered. WhatsApp delivery can be assessed independently once the invoice content, recipient handling and delivery method are understood; it is not assumed to be a legal prerequisite.

Branch and checkout information is recorded in [active work branches](../TRACKER.md#active-work-branches); verify it before relying on it. This overview does not authorize work or replace feature evidence.
