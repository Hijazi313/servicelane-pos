# Stock cycle — phase tracker

Parent: [Inventory](../../README.md). Specification: [spec.md](spec.md). IN-01 is accepted and closed under the source and offline evidence limits; database execution is not authorized.

## Authorization and assignment

On 2026-12-04 the user agreed the simple first cycle and asked to move forward. Scope is discovery and planning documentation; specification approval is distinct from implementation. No code, database access, migration, installation, deployment or publication is authorized by this instruction. Apply the project verification policy.

On 2026-12-04 the user directed closure of this discovery discussion and deferred API and data design to a future thread. This revises IN-00's exit to the agreed scope and recorded examples; it does not approve the detailed specification or authorize implementation.

On 2026-12-11 the user authorized IN-01 planning and documentation only, expressly excluding code, database access, migrations, dependency installation and deployment. The user subsequently requested coverage of dozens, cases and containers; [IN-D04](decisions.md#in-d04--purchase-packages) records the proposed package design. On 2026-12-11 the user approved the IN-01 specification, including the described staff access and package workflow. Approval does not authorize implementation, database access, migrations, installation or deployment.

On 2026-12-11 the user authorized IN-01 backend implementation, migration source and focused offline checks. No database access or migration execution is authorized.

## Phases and active task

| Phase | Outcome | Status | Exit / evidence |
| --- | --- | --- | --- |
| IN-00 | Agree initial stock cycle and record representative examples. | complete | User-directed scope closeout; [decisions](decisions.md) and [examples](spec.md#acceptance-examples) recorded. Detailed design and open questions remain pending. |
| IN-01 | Stock items and manual movements. | complete | User accepted source and offline evidence scope; PostgreSQL verification deferred. [Closeout](#in-01-acceptance-and-closeout--2026-12-12). |
| IN-02 | Recipe setup and whole-order Kitchen consumption. | proposed | [Proposed behavior and criteria](spec.md#in-02-recipe-driven-consumption--proposed-for-review); product decisions, contract and implementation authorization pending. |
| Later | Whole-order cancellation integration; purchasing and receiving. | proposed | Cancellation is a prerequisite to the complete trading workflow; PO/GRN requires separate discovery and authorization. |

Proposed dependency order after discovery: (1) stock items, units, movements and balances; (2) recipe/direct-item configuration against existing Menu identities; (3) Kitchen dispatch/preparation integration and immutable consumption snapshots; (4) cancellation integration using the agreed rule. Later stages depend on earlier capabilities; exact scope, acceptance and authorization remain open. Cancellation must be available before claiming the affected complete trading workflow is ready.

| Active task | Status | Evidence / exit |
| --- | --- | --- |
| Implement IN-01 source and focused offline checks | complete | [Manual contract and IN-M01–09](spec.md#manual-stock-phase--approved); database execution remains separately authorized. |

## Completion shape

IN-00 delivers agreed scope, recorded decisions, proposed examples and a dependency order. The IN-01 API and persistence source are implemented and mounted and accepted under the recorded development scope; migration application and database behavior remain unverified. Printing, per-dish timing and complex batch workflows remain outside the initial cycle.

## Evidence and handoff

Planning examples and user discussion are recorded in the specification and decisions; none constitute runtime or device evidence. Source inspection confirms existing Kitchen state and Menu limits through linked capabilities/specification. IN-01 contract and acceptance criteria were approved by the user. Other base units and fractional individual items remain outside this approved scope until a need is established. Later integration and cancellation decisions remain pending. Source and offline evidence is recorded below; no PostgreSQL evidence exists. Before resuming, inspect the current checkout and Git status. No tests or database runs performed for planning. [INC-20261204-01](../../../../../../../../docs/quality/agent-incidents.md#inc-20261204-01--inventory-discovery-entered-without-phase-gate) records the corrected phase-entry omission; prevention review is pending.

## Earlier design handoff — 2026-12-11

The source status in this historical handoff is superseded by the next section.

IN-01 proposes item creation, immutable units and purchase packages, manual movement history, exact quantities, retry and count concurrency, scoped access and paged reads. Sales consumption, recipe setup and Kitchen/cancellation integration remain absent. The user subsequently authorized source implementation and offline checks. Quantity arithmetic, movement calculation, input normalization, signed cursor and preliminary schema/migration source are present; API, persistence adapters, access, retries and pagination integration remain to be built. TypeScript compilation and five focused offline tests passed on Node 24.18.1, below the supported minimum; the architecture scan found no violations. Migration source is preliminary and has not been executed or persistence-verified. No database access, migration execution, installation or deployment occurred. Continue IN-01 implementation before acceptance; persistence verification requires separate authorization. Incidents: none for this work; prior incident prevention review remains pending.

## IN-01 source and offline verification — 2026-12-11

IN-01 source implements the eight approved item, package and movement routes; signed-in scope and CSRF use Authentication, with mutation work in `runIdentified`. That existing path takes an installation-wide PostgreSQL transaction advisory lock, serializing all current Inventory mutations; item balance reads additionally lock the branch balance row. Retry lookup, ledger/balance changes and retry-result persistence share that transaction. These source mechanisms have not been verified on real PostgreSQL. Inventory reuses the existing installation cursor key with a distinct HMAC prefix; key rotation invalidates existing Inventory and Orders cursors.

Generated migration `0010_bright_norrin_radd.sql` and snapshot are source only. Two reviewed cross-module ownership foreign keys are explicit SQL in that migration rather than Drizzle schema imports; they are absent from the generated snapshot and must be maintained explicitly if the referenced tables change. No database access, migration execution, dependency installation or deployment was performed. A database without migration 0010 lacks the Inventory tables; Inventory requests requiring persistence fail until a separately authorized migration is applied.

On Node 24.21.0, `npm run test:inventory --prefix apps/api` passed 21 focused tests, including actual HTTP guard/DTO/filter routes, synthetic transactional service and retry scenarios, signed cursor continuity across synthetic instances, application composition and generated SQL/row-lock inspection through a simulated SQL driver. This is offline evidence only: real PostgreSQL locking, concurrent writes, migrations, rollback, durability, restart and production performance remain unverified. Source review and the tests do not establish operational release or user acceptance.

On 2026-12-12 the user deferred database verification and directed that IN-01 remain marked implemented in source, with database behavior unverified. No database verification procedure or execution is requested now. Implementation acceptance remains separate and has not been given. Migration 0010 has not been executed in this work; a later database check and execution require separate authorization. Recipes, Kitchen deductions and cancellation are outside IN-01. Incidents: none confirmed for this source work; prior incident prevention review remains pending.

## Earlier thread handoff — 2026-12-12

IN-01 remains implemented in source with 21 prior focused offline checks; it is not user-accepted. The user deferred database verification, and no database execution, migration application or verification procedure is authorized by that deferral. In the next thread, review the implementation against the approved manual-stock contract and its recorded offline evidence, then discuss acceptance separately. Do not interpret this handoff as authorization for database access, deployment, publication or the recipe/Kitchen phases.

Work is in the shared checkout on `codex/in-01-inventory-design`, based on local `main` at `310c921`. The [cursor and shared HTTP follow-ups](../../../../../../../../KNOWN-ISSUES.md#ki-02--kitchen-queue-cursors-do-not-survive-api-restarts) remain separate. Incidents: none confirmed for this closeout; the incident log's review date is overdue, with 26 entries explicitly marked user review pending (eight entries have open status, with overlap).

## IN-01 acceptance and closeout — 2026-12-12

The user accepted IN-01 under the recorded source and offline evidence limits and authorized local documentation closeout only. The preceding review found no confirmed material source defect; the 21 prior focused offline checks were not rerun for closeout. IN-01 is complete under this revised development scope, not a claim of verified database behavior or release readiness. Migration 0010 has not been executed in this work. PostgreSQL migration, transactions, concurrency, rollback, durability, restart and performance remain unverified and deferred.

The user noted that later manual testing can support marking the phase or database behavior verified. Record the actual test and its scope when available; a manual result establishes only the behavior exercised, and concurrency or recovery claims require corresponding evidence. Future database access and migration execution need separate authorization. IN-02 onward remains proposed; no later phase, deployment or publication is authorized by this closeout. Work remains local on `codex/in-01-inventory-design`. Incidents: none confirmed for this closeout; the incident review is overdue, with 26 entries marked user review pending.

## IN-02 planning — 2026-12-12

The user requested planning and documentation only, with no implementation, database access, migrations, installation, deployment or later-phase activation. [Proposed scope and acceptance](spec.md#in-02-recipe-driven-consumption--proposed-for-review) and [decisions](decisions.md#in-02-planning-proposals--2026-12-12) identify prerequisites and review choices. The user confirmed that missing recipes block dispatch unless the selection is explicitly marked untracked; mapping details remain open. Other product choices and source authorization remain pending. IN-01 remains accepted under its prior source/offline limits; runtime persistence remains unverified.

| Active task | Status | Evidence / exit |
| --- | --- | --- |
| Define IN-02 scope and review choices | awaiting acceptance | Review the proposed criteria and blocking choices; then specify contracts before any separately authorized implementation. |

Completion shape: a reviewable backend consumption proposal and explicit cancellation dependency, not working recipes or a complete trading flow. PO/GRN remains independent future discovery. No tests or database operations were run for this documentation. Incidents: the communication concern is recorded as a [skill gotcha](../../../../../../../../.agents/skills/spec-driven-delivery/gotchas/open-decisions-in-handoffs.md); earlier incident prevention review remains pending. The pending count was not verified for this handoff.
