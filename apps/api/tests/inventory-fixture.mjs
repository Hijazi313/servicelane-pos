import { randomUUID } from 'node:crypto';
import { InventoryStore } from '../dist/inventory-check/modules/inventory/application/inventory-store.js';
import { InventoryService } from '../dist/inventory-check/modules/inventory/application/inventory.service.js';
import { InventoryCursor } from '../dist/inventory-check/modules/inventory/application/inventory-cursor.js';
import { AccessError } from '../dist/inventory-check/modules/authentication/application/access-policy.js';

class MemoryInventoryStore extends InventoryStore {
  // Keep synthetic records isolated to one fixture.
  constructor() { super(); this.state = { items: [], packages: [], movements: [], retries: [] }; }
  // Read only the item belonging to the supplied installation scope.
  async item(scope, id) { return this.state.items.find(row => row.businessId === scope.businessId && row.branchId === scope.branchId && row.id === id); }
  // Return a deterministic bounded page of branch items.
  async items(scope, after, limit) { return this.state.items.filter(row => row.businessId === scope.businessId && row.branchId === scope.branchId && (!after || row.id > after)).sort((a, b) => a.id.localeCompare(b.id)).slice(0, limit); }
  // Return only package definitions from the selected business and item.
  async packages(scope, itemId) { return this.state.packages.filter(row => row.businessId === scope.businessId && row.itemId === itemId); }
  // Return package definitions for the selected item page.
  async packagesForItems(scope, itemIds) { return this.state.packages.filter(row => row.businessId === scope.businessId && itemIds.includes(row.itemId)); }
  // Find an item-owned package.
  async package(scope, itemId, id) { return this.state.packages.find(row => row.businessId === scope.businessId && row.itemId === itemId && row.id === id); }
  // Find a branch- and item-scoped movement.
  async movement(scope, itemId, id) { return this.state.movements.find(row => row.businessId === scope.businessId && row.branchId === scope.branchId && row.itemId === itemId && row.id === id); }
  // Page history by descending revision.
  async movements(scope, itemId, before, limit) { return this.state.movements.filter(row => row.businessId === scope.businessId && row.branchId === scope.branchId && row.itemId === itemId && (before === undefined || row.revision < before)).sort((a, b) => a.revision > b.revision ? -1 : 1).slice(0, limit); }
  // Emulate JSONB's reordered request keys for retry comparisons.
  async retry(scope, operation, target, key) {
    const row = this.state.retries.find(value => value.businessId === scope.businessId && value.operation === operation && value.target === target && value.key === key);
    return row && { request: Object.fromEntries(Object.entries(row.request).reverse()), result: structuredClone(row.result) };
  }
  // Store the request and result only inside the transaction fixture.
  async saveRetry(scope, operation, target, key, request, result) { this.state.retries.push({ businessId: scope.businessId, operation, target, key, request: structuredClone(request), result: structuredClone(result) }); }
  // Enforce case-insensitive item names in the business.
  async itemNameExists(scope, name) { return this.state.items.some(row => row.businessId === scope.businessId && row.name.toLowerCase() === name.toLowerCase()); }
  // Store an item and its opening movement together.
  async createItem(scope, item, opening) { this.state.items.push({ ...scope, ...item }); this.state.movements.push({ ...scope, ...opening }); }
  // Add an item-owned package definition.
  async createPackage(scope, itemId, itemPackage) { this.state.packages.push({ businessId: scope.businessId, itemId, ...itemPackage }); }
  // Append a movement and replace the matching branch balance.
  async appendMovement(scope, movement) {
    const item = await this.item(scope, movement.itemId);
    if (!item || item.revision !== movement.revision - 1n) throw new Error('stale synthetic balance');
    item.amount = movement.balanceAfter; item.revision = movement.revision;
    this.state.movements.push({ ...scope, ...movement });
  }
}

// Build a serialized synthetic authorization boundary with rollback on failure.
export function inventoryFixture() {
  const store = new MemoryInventoryStore(), installation = { businessId: randomUUID(), branchId: randomUUID() }, actorId = randomUUID();
  let tail = Promise.resolve();
  const access = {
    // Simulate current identity and reject invalid sessions before a read.
    async identify(proof) {
      if (proof.session !== 'session') throw new AccessError('UNAUTHENTICATED', 'Authentication required');
      return { actorId, actorRole: 'staff', installation };
    },
    // Serialize writes and restore synthetic state on failure, like the authorized transaction.
    async runIdentified(proof, work) {
      const run = tail.then(async () => {
        await access.identify(proof);
        if (proof.csrf !== 'csrf') throw new AccessError('FORBIDDEN', 'Access denied');
        const before = structuredClone(store.state);
        try { return await work({ actorId, installation, transaction: {} }); }
        catch (error) { store.state = before; throw error; }
      });
      tail = run.then(() => undefined, () => undefined);
      return run;
    },
  };
  return { store, installation, actorId, access, proof: { session: 'session', csrf: 'csrf' }, service: new InventoryService(access, store, new InventoryCursor(Buffer.alloc(32, 9))) };
}
