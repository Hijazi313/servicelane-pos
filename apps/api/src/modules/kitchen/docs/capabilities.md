# Kitchen capability index

Identity-only source change: active routes require signed-in identity rather than role or branch-grant admission; transaction and branch scoping remain.

Kitchen dispatch, queue/read and state transitions are implemented. PostgreSQL K01–K04 evidence and final frozen-build D01 passed; KT-02 technical verification is complete. Backend development scope was user-accepted on 2026-10-25; operational release remains separate. See the [tracker](features/preparation/phase-tracker.md) for evidence and limits.

| Capability | Public entry point | Purpose | Important constraints |
| --- | --- | --- | --- |
| Dispatch captured order | [KitchenController](../http/kitchen.controller.ts) `POST /api/v1/kitchen/tickets` | One preparation-only ticket per authorized branch/order | Staff/admin + current session/CSRF; trusted Orders projection in same authorized transaction; no payment prerequisite; retries preserve current state |
| Queue summaries and ticket read | [KitchenController](../http/kitchen.controller.ts) `GET /api/v1/kitchen/tickets`, `GET /:id` | Finite position-fenced pages and full preparation read | Current business/branch; default 25/max 100 summaries; signed cursors bind scope/limit and expire on API restart; ready retained; no customer/money data; full-ticket response limited to 1 MiB with future timestamp reservation |
| Order status lookup | `GET /api/v1/kitchen/tickets/order-status` | Read Kitchen states for up to 100 order IDs | Scoped to the signed-in business and branch; omitted IDs have no visible ticket; status is current only at read time. |
| Preparation state | [KitchenController](../http/kitchen.controller.ts) `PUT /:id/state` | queued→preparing→ready with expected revision | Staff/admin + CSRF; immediate same-target retry supported; delayed/stale conflict; actor stamps internal, no backward/amend/cancel |

Only KitchenModule is exported for composition; no Kitchen application provider or persistence interface is exposed across modules.

IN-02 source adds a saved `stockWarning` to the triggering dispatch or preparation response and its supported replay. Staff screens do not display it; database atomicity and other clients remain unverified. The [Inventory specification](../../inventory/docs/features/stock-cycle/spec.md#detailed-backend-contract--accepted) owns the contract.

## REST API adoption

All four ticket routes adopted [REST API skill v0.4.0](../../../../../../.agents/skills/rest-api-contracts/SKILL.md) on **2026-10-25**. See the [contract](features/preparation/spec.md#rest-api-adoption--2026-10-25) for behavior and compatibility, and the [adoption record](features/preparation/phase-tracker.md#rest-api-adoption-result--2026-10-25) for the exact baseline, verification and limits. Reassess affected routes when the skill or convention changes.


Readable order number source: ticket details and summaries include the originating `orderNumber`. Migration 0009 copies it to existing tickets without changing preparation JSON; this is unexecuted and unverified on PostgreSQL.
