# Inventory

Status: initial discovery closed under user-directed scope; no implementation. Coordinator: current solo agent. Active phase: none; IN-01 design is next.

Inventory will own branch-scoped stock items, quantities and movements. It depends on Menu for saleable selections, Orders for order history, Kitchen for preparation events, and existing business/access boundaries. No direct writes to another module's data are planned. The agreed simple cycle and proposed acceptance examples live in the [feature specification](features/stock-cycle/spec.md); material choices live in [decisions](features/stock-cycle/decisions.md).

## Public capabilities

[Capability index](capabilities.md): none implemented.

## Phases

| Phase        | Outcome                                                   | Status   | Dependency / exit                                                                             |
| ------------ | --------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------- |
| IN-00        | Agree the first stock cycle and record examples | complete | User-directed scoped closeout; see [tracker](features/stock-cycle/phase-tracker.md) |
| IN-01 onward | Deliver the agreed cycle in small increments              | proposed | IN-00 decisions, approved contracts and separate implementation authorization                 |

Detailed priorities, deferred work and open decisions are owned by the feature documents. Phase boundaries remain proposed. No module source, schema, API, database changes or deployment are authorized by discovery.
