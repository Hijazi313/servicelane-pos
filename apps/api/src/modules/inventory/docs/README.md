# Inventory

Status: IN-01 accepted and closed under its source and offline evidence scope; PostgreSQL verification is deferred and database behavior remains unverified.

Inventory will own branch-scoped stock items, quantities and movements. It depends on Menu for saleable selections, Orders for order history, Kitchen for preparation events, and existing business/access boundaries. No direct writes to another module's data are planned. The agreed simple cycle and proposed acceptance examples live in the [feature specification](features/stock-cycle/spec.md); material choices live in [decisions](features/stock-cycle/decisions.md).

## Public capabilities

[Capability index](capabilities.md): source capabilities and verification limits.

## Phases

| Phase        | Outcome                                                   | Status   | Dependency / exit                                                                             |
| ------------ | --------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------- |
| IN-00        | Agree the first stock cycle and record examples | complete | User-directed scoped closeout; see [tracker](features/stock-cycle/phase-tracker.md) |
| IN-01 | Stock items and manual movements | complete | Accepted under source and offline evidence scope; PostgreSQL verification deferred |
| IN-02 | Recipe and Kitchen integration | in progress | Source and offline verification underway; user acceptance and database behavior remain separate |
| Later, after automatic consumption | Purchasing and delivery receiving, including purchase orders (POs) and goods received notes (GRNs) | proposed | Confirm the restaurant's ordering and delivery workflow, supplier information and relationship to existing stock receipts; define scope and phase boundaries before approval. |

The user requested PO and GRN planning after automatic consumption on 2026-12-12. The precise phase number and whether purchase requisitions or approvals are needed remain open. Purchasing can be scoped independently of recipe automation; its place in the delivery sequence should be revisited if the restaurant needs delivery or invoice tracking sooner. Detailed priorities, deferred work and open decisions are owned by the feature documents. IN-01 source authorization does not authorize database access, migration execution, deployment or later phases.
