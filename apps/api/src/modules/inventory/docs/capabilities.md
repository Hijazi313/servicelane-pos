# Inventory capability index

IN-01 is implemented in source, mounted in AppModule and accepted under the recorded source and offline evidence scope. Migration and real PostgreSQL behavior remain unverified and require separate authorization. [Acceptance and limits](features/stock-cycle/phase-tracker.md#in-01-acceptance-and-closeout--2026-12-12).

| Capability | Public entry point | Purpose | Important constraints |
| --- | --- | --- | --- |
| Stock item and package maintenance | [InventoryController](../http/inventory.controller.ts) (`POST/GET /api/v1/inventory/stock-items`, detail and package routes) | Create scoped items with an opening movement and reusable purchase packages; inspect balances | Signed-in identity and trusted installation, mutation CSRF, immutable base units and package definitions, durable retry keys. Source/offline evidence only. |
| Manual movements and history | [InventoryController](../http/inventory.controller.ts) (`POST/GET /stock-items/:id/movements`, detail) | Record receipts, waste and counts and inspect attributed history | Exact quantities, permitted negative balances, revision-protected counts, transactionally saved retry result and ledger. PostgreSQL locking, rollback, constraints and durable replay unverified. |
| Inventory module composition | [InventoryModule](../public.ts) | Mount the inventory API in the application | No cross-module stock consumption capability is exposed in IN-01. |
| Recipe and consumption setting maintenance | [RecipeController](../http/recipe.controller.ts) and [ConsumptionSettingController](../http/consumption-setting.controller.ts) | Configure business recipes and the capture-time deduction rule | IN-02 source under verification; scoped identity checks, revision preconditions and staff access; database behavior unverified. |
| Kitchen stock consumption | [ConsumptionService](../public.ts) | Snapshot recipes and deduct exact quantities in the caller's authorized transaction | IN-02 source under verification; Kitchen triggers consumption; database atomicity, replay and locking remain unverified. |

The [approved specification](features/stock-cycle/spec.md) owns contract details. IN-02 is not user-accepted; staff warning presentation remains separate.
