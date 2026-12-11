# Inventory

Status: IN-01 source implementation and focused offline checks complete; PostgreSQL verification is deferred and database behavior is unverified; user acceptance remains pending. Coordinator: current solo agent.

Inventory will own branch-scoped stock items, quantities and movements. It depends on Menu for saleable selections, Orders for order history, Kitchen for preparation events, and existing business/access boundaries. No direct writes to another module's data are planned. The agreed simple cycle and proposed acceptance examples live in the [feature specification](features/stock-cycle/spec.md); material choices live in [decisions](features/stock-cycle/decisions.md).

## Public capabilities

[Capability index](capabilities.md): source capabilities and verification limits.

## Phases

| Phase        | Outcome                                                   | Status   | Dependency / exit                                                                             |
| ------------ | --------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------- |
| IN-00        | Agree the first stock cycle and record examples | complete | User-directed scoped closeout; see [tracker](features/stock-cycle/phase-tracker.md) |
| IN-01 | Stock items and manual movements | active | Implemented in source; PostgreSQL verification deferred and acceptance pending |
| IN-02 onward | Recipe and Kitchen integration | proposed | IN-01 and separately approved integration behavior |

Detailed priorities, deferred work and open decisions are owned by the feature documents. IN-01 source authorization does not authorize database access, migration execution, deployment or later phases.
