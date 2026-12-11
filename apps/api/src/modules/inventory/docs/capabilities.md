# Inventory capability index

IN-01 is implemented in source and mounted in AppModule. Focused offline checks pass; migration and real PostgreSQL behavior are unverified and require separate authorization. [Evidence and limits](features/stock-cycle/phase-tracker.md#in-01-source-and-offline-verification--2026-12-11).

| Capability | Public entry point | Purpose | Important constraints |
| --- | --- | --- | --- |
| Stock item and package maintenance | [InventoryController](../http/inventory.controller.ts) (`POST/GET /api/v1/inventory/stock-items`, detail and package routes) | Create scoped items with an opening movement and reusable purchase packages; inspect balances | Signed-in identity and trusted installation, mutation CSRF, immutable base units and package definitions, durable retry keys. Source/offline evidence only. |
| Manual movements and history | [InventoryController](../http/inventory.controller.ts) (`POST/GET /stock-items/:id/movements`, detail) | Record receipts, waste and counts and inspect attributed history | Exact quantities, permitted negative balances, revision-protected counts, transactionally saved retry result and ledger. PostgreSQL locking, rollback, constraints and durable replay unverified. |
| Inventory module composition | [InventoryModule](../public.ts) | Mount the inventory API in the application | No cross-module stock consumption capability is exposed in IN-01. |

The [approved specification](features/stock-cycle/spec.md) owns contract details; recipe/Kitchen integration remains planned and unavailable.
