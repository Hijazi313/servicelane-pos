# Stock cycle — phase tracker

Parent: [Inventory](../../README.md). Specification: [spec.md](spec.md). Owner: current solo agent. Active phase: none; IN-01 design is next.

## Authorization and assignment

On 2026-12-04 the user agreed the simple first cycle and asked to move forward. Scope is discovery and planning documentation; specification approval is distinct from implementation. No code, database access, migration, installation, deployment or publication is authorized by this instruction. Apply the project verification policy.

On 2026-12-04 the user directed closure of this discovery discussion and deferred API and data design to a future thread. This revises IN-00's exit to the agreed scope and recorded examples; it does not approve the detailed specification or authorize implementation.

## Phases and active task

| Phase | Outcome | Status | Exit / evidence |
| --- | --- | --- | --- |
| IN-00 | Agree initial stock cycle and record representative examples. | complete | User-directed scope closeout; [decisions](decisions.md) and [examples](spec.md#acceptance-examples) recorded. Detailed design and open questions remain pending. |
| IN-01 | Stock items and manual movements. | proposed | [Manual stock criteria](spec.md#manual-stock-phase--proposed); contracts, implementation permission and acceptance pending. |
| IN-02 onward | Recipe setup, automatic consumption and cancellation integration. | proposed | IN-01 and agreed cross-module behavior; phase boundaries and authorization remain pending. |

Proposed dependency order after discovery: (1) stock items, units, movements and balances; (2) recipe/direct-item configuration against existing Menu identities; (3) Kitchen dispatch/preparation integration and immutable consumption snapshots; (4) cancellation integration using the agreed rule. Later stages depend on earlier capabilities; exact scope, acceptance and authorization remain open. Cancellation must be available before claiming the affected complete trading workflow is ready.

No active task in this phase. The next thread should develop IN-01 API and data design, including units, quantity validation, access and acceptance criteria, before source work.

## Completion shape

IN-00 delivers agreed scope, recorded decisions, proposed examples and a dependency order. The detailed specification, API/data design and acceptance criteria remain to be reviewed and completed in later work. It delivers no usable Inventory API or database tables. Printing, per-dish timing and complex batch workflows remain outside the initial cycle.

## Evidence and handoff

Planning examples and user discussion are recorded in the specification and decisions; none constitute runtime or device evidence. Source inspection confirms existing Kitchen state and Menu limits through linked capabilities/specification. Next thread: prepare IN-01 design and resolve its relevant [open decisions](decisions.md#open-decisions); later integration and cancellation decisions remain pending. Before resuming, inspect the current checkout and Git status. No tests or database runs performed for planning. [INC-20261204-01](../../../../../../../../docs/quality/agent-incidents.md#inc-20261204-01--inventory-discovery-entered-without-phase-gate) records the corrected phase-entry omission; prevention review is pending.
