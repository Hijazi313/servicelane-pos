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
| IN-02 | Recipe setup and whole-order Kitchen consumption. | in progress | [Accepted design and criteria](spec.md#in-02-recipe-driven-consumption--proposed-for-review); source and offline verification underway, user acceptance separate. |
| Later | Whole-order cancellation integration; purchasing and receiving. | proposed | Cancellation is a prerequisite to the complete trading workflow; PO/GRN requires separate discovery and authorization. |

Proposed dependency order after discovery: (1) stock items, units, movements and balances; (2) recipe/direct-item configuration against existing Menu identities; (3) Kitchen dispatch/preparation integration and immutable consumption snapshots; (4) cancellation integration using the agreed rule. Later stages depend on earlier capabilities; exact scope, acceptance and authorization remain open. Cancellation must be available before claiming the affected complete trading workflow is ready.

| Active task | Status | Evidence / exit |
| --- | --- | --- |
| Implement IN-02 source and focused offline checks | in progress | [Implementation start](#in-02-implementation-start--2026-12-13); database execution remains separately authorized. |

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

The user requested planning and documentation only, with no implementation, database access, migrations, installation, deployment or later-phase activation. [Proposed scope and acceptance](spec.md#in-02-recipe-driven-consumption--proposed-for-review) and [decisions](decisions.md#in-02-planning-proposals--2026-12-12) identify prerequisites and review choices. The user confirmed that missing recipes block dispatch unless the selection is explicitly marked untracked; mapping details remain open. The user selected Kitchen dispatch as the default deduction event while retaining the business choice, and deferred support for orders captured before the feature in development. The user confirmed both event choices, dispatch-time recipe quantities, named negative-stock warnings, cancellation as the next dependent increment, and backend-first sequencing with staff screens planned separately. Technical contracts, remaining choices and source authorization remain pending. IN-01 remains accepted under its prior source/offline limits; runtime persistence remains unverified.

| Active task | Status | Evidence / exit |
| --- | --- | --- |
| Define IN-02 scope and review choices | awaiting acceptance | Review the proposed criteria and blocking choices; then specify contracts before any separately authorized implementation. |

Completion shape: a reviewable backend consumption proposal and explicit cancellation dependency, not working recipes or a complete trading flow. PO/GRN remains independent future discovery. No tests or database operations were run for this documentation. Incidents: the communication concern was recorded in the separate guidance workstream; earlier incident prevention review remains pending. The pending count was not verified for this handoff.

## IN-02 identity discovery — 2026-12-12

Source inspection found captured component item/variant IDs, component quantities and add-on IDs in the Orders preparation projection. [Proposed mapping and limits](spec.md#recipe-identity-discovery--source-inspection) support continued contract design; identity lifecycle and cross-module validation remain to be established. No implementation, database access or runtime verification was performed.

## IN-02 detailed design — 2026-12-12

The user requested continuation of planning under the existing planning-only boundary. The [proposed backend contract](spec.md#detailed-backend-contract--accepted) now describes recipe and setting operations, transaction ownership, event binding, retries, warnings and evidence. Source review found that the Kitchen web validator accepts extra fields but does not display warnings, and Menu allows add-on definitions to be removed while captured orders retain their identities. The proposed captured-order validation path addresses the historical add-on case without changing Menu retention; validate its scope and authorization. Exact bounded error schemas and broader client compatibility remain to be settled before implementation readiness. No source implementation, database access, migrations, installation or deployment occurred. Existing IN-01 persistence remains unverified.

## IN-02 integration design checks — 2026-12-12

The user confirmed continuing the two engineering checks in planning scope. Source inspection supports an acyclic proposal: Business owns the setting, Orders reads it on capture, Inventory verifies historical selections through Orders, and Kitchen calls Inventory for consumption. The proposed Kitchen mutation response carries a bounded saved warning while preserving existing retry behavior. The current web validator accepts additional fields but does not show warnings; broader client compatibility and runtime wiring are unverified. [Detailed design](spec.md#detailed-backend-contract--accepted) remains proposed; bounded missing-recipe problem details need final specification. No source code, database access, migrations, installation or deployment occurred.

## IN-02 implementation readiness — 2026-12-12

The user asked to finish preparation without repeated routine questions. The [detailed proposed contract](spec.md#detailed-backend-contract--accepted) specifies recipe/setting operations, missing-recipe recovery and bounded errors, transaction and retry ownership, compatibility, acceptance and evidence limits. The installation-wide mutation lock exists in source; actual PostgreSQL behavior is unverified. The existing Kitchen web validator tolerates extra fields but does not render warnings, so staff-visible use requires separately scoped frontend work. The existing one-MiB ticket limit is reserved at dispatch for a full possible warning; extreme orders may be rejected at dispatch if the response cannot fit. No operational capacity measurements exist.

Readiness: the proposed backend specification is ready for user review and a separately authorized source implementation. User-selected product behavior is confirmed; technical endpoint names, response additions and implementation are proposed, not yet approved. Proposed implementation scope is backend source, migration source without execution, affected documentation and focused offline checks; exclude cancellation, staff screens, PO/GRN, database access, migration execution, dependency installation and deployment unless separately authorized. Existing staged changes are preserved; later readiness edits are unstaged in the same files. Runtime persistence, compatibility with other clients, and acceptance remain open. Incidents: the communication concern was recorded in the separate guidance workstream; prior incident prevention review remains pending.

## IN-02 design acceptance — 2026-12-12

The user accepted the [backend design](spec.md#detailed-backend-contract--accepted), including its proposed Kitchen response change. This is specification acceptance, not implementation authorization or evidence of runtime behavior. The prior planning-only restrictions remain: no source implementation, database access, migration execution, dependency installation or deployment. Backend implementation and verification require separate authorization; cancellation, staff screens and purchasing remain outside IN-02.

## IN-02 implementation start — 2026-12-13

The user authorized IN-02 backend source, the accepted Kitchen response change, migration source without execution, affected documentation, focused offline checks and local topic-branch commits. Database access, migration execution, installation, deployment, push, PR and merge are excluded; cancellation, staff screens and purchasing remain outside scope. Implementation is not acceptance.

Work has started on exact recipe quantity aggregation, with a focused test. The helper is not wired into an application flow: recipes, the setting, order binding, durable snapshots, stock movements, Kitchen integration, migration source and their checks remain to be implemented. The existing topic branch and its staged and unstaged planning changes are preserved. On Node 24.21.0, the existing Inventory offline suite passed 22 tests, including the new aggregation test; this establishes no database or integrated consumption behavior. No database access or migration execution occurred. Incidents: none identified for this work. Implementation remains in progress and unaccepted.

## IN-02 source verification — 2026-12-13

Source implements revision-protected setting and recipe routes, same-business Menu and captured-order identity checks, capture-time event binding, recipe and quantity snapshots, Kitchen-triggered stock movements and saved warning replay. The Inventory and Kitchen modules are composed in the application; migration 0011 is generated source only and has not been executed. The web client does not display stock warnings. Orders captured before this source have no rule and fail dispatch without a guessed backfill.

On Node 24.21.0, the Inventory suite passed 25 tests and the Kitchen suite passed 18 tests. These include synthetic recipe setup, exact aggregation, captured recipe immutability, event replay, route validation and injected rollback; they do not establish real PostgreSQL transactions, locking, uniqueness, migration execution, durability or restart. The Orders suite passed 19 of 20 tests: an existing test still expects staff policy updates to be forbidden, while the current identity-only contract permits them. The new capture-time rule and replay test passed. The existing HTTP architecture scan passed with zero findings. Other clients' compatibility is unverified. No database access, migration execution, installation, deployment or publication occurred. Implementation is not user acceptance. [INC-20261213-01](../../../../../../../../docs/quality/agent-incidents.md#inc-20261213-01--in-02-work-stopped-before-the-authorized-outcome) records the earlier incomplete handoffs; prevention review remains pending.

The incident review date is overdue; 38 incident entries contain pending-review markers. The source checkpoint is local; the pre-existing staged design changes and later tracker/spec edits remain in the checkout.

## IN-02 integration preparation — 2026-12-13

The user requested publication and merge. An isolated merge branch is based on main and contains the IN-02 changes without the earlier separate guidance commit; the original checkout and staged work remain preserved. This does not imply acceptance or authorize database access, migration execution or deployment.

The earlier Orders failure was a stale test expectation: the current identity-only flow permits staff to update capture limits. The test was corrected without changing access behavior. On Node 24.21.0 the isolated merge checkout passed the focused Orders (20), Inventory (25), and Kitchen (18) suites and the HTTP boundary scan. These synthetic checks do not establish PostgreSQL behavior or acceptance.
