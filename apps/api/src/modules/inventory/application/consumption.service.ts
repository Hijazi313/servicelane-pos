import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AuthorizedScope } from '../../authentication/public.js';
import type { ConsumptionEvent } from '../../business/public.js';
import type { OrderPreparation } from '../../orders/public.js';
import { aggregateConsumption, type ResolvedSelection } from '../domain/recipe-consumption.js';
import { checkedBalance, formatQuantity, parseQuantity, QuantityError } from '../domain/quantity.js';
import { InventoryStore, type MovementRecord } from './inventory-store.js';
import { RecipeStore, type RecipeKind } from './recipe-store.js';
import { ConsumptionStore, type ConsumptionRecord, type SnapshotRecipe, type StockWarning } from './consumption-store.js';

export class ConsumptionError extends Error {
  constructor(readonly code: 'RECIPE_SETUP_REQUIRED' | 'CONSUMPTION_SETTING_UNAVAILABLE', readonly missing?: { kind: RecipeKind; id: string; name: string }[], readonly hasMore = false) { super(code); }
}
@Injectable()
export class ConsumptionService {
  constructor(private readonly recipes: RecipeStore, private readonly inventory: InventoryStore, private readonly consumptions: ConsumptionStore) {}
  async get(scope: AuthorizedScope, orderId: string) { return this.consumptions.get(scope.installation, orderId, scope.transaction); }
  async prepare(scope: AuthorizedScope, order: OrderPreparation, event: ConsumptionEvent | undefined): Promise<ConsumptionRecord> {
    if (!event) throw new ConsumptionError('CONSUMPTION_SETTING_UNAVAILABLE');
    const selections = order.lines.flatMap(line => [
      ...line.components.map(component => ({ kind: 'variant' as const, id: component.variantId, name: component.variantName, count: line.quantity * component.quantity })),
      ...line.addOns.map(addOn => ({ kind: 'add-on' as const, id: addOn.id, name: addOn.name, count: line.quantity })),
    ]);
    const missing = new Map<string, { kind: RecipeKind; id: string; name: string }>(), resolved: ResolvedSelection[] = [], capturedRecipes: SnapshotRecipe[] = [];
    for (const selection of selections) {
      const recipe = await this.recipes.get(scope.installation.businessId, selection.kind, selection.id, scope.transaction);
      if (!recipe) { missing.set(`${selection.kind}:${selection.id}`, { kind: selection.kind, id: selection.id, name: selection.name }); continue; }
      capturedRecipes.push({ kind: selection.kind, id: selection.id, count: selection.count, state: recipe.state, revision: recipe.revision,
        ingredients: recipe.ingredients.map(ingredient => ({ stockItemId: ingredient.stockItemId, quantity: ingredient.quantity })) });
      const ingredients = [];
      for (const ingredient of recipe.ingredients) {
        const item = await this.inventory.item(scope.installation, ingredient.stockItemId, scope.transaction);
        if (!item) throw new Error('Stored recipe item unavailable');
        ingredients.push({ ...ingredient, unit: item.unit });
      }
      resolved.push({ count: selection.count, ingredients });
    }
    if (missing.size) {
      const all = [...missing.values()].sort((a, b) => a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      if (Buffer.byteLength(JSON.stringify(all.slice(0, 50)), 'utf8') > 1024 * 1024 - 4096) throw new Error('Invalid captured recipe selections');
      throw new ConsumptionError('RECIPE_SETUP_REQUIRED', all.slice(0, 50), all.length > 50);
    }
    const snapshot = [];
    for (const total of aggregateConsumption(resolved)) {
      const item = await this.inventory.item(scope.installation, total.stockItemId, scope.transaction);
      if (!item) throw new Error('Stored recipe item unavailable');
      snapshot.push({ stockItemId: item.id, name: item.name, amount: formatQuantity(total.amount) });
    }
    const record = { event, snapshot, recipes: capturedRecipes, warning: null };
    await this.consumptions.save(scope.installation, order.orderId, record, scope.transaction);
    return record;
  }
  async consume(scope: AuthorizedScope, orderId: string, record: ConsumptionRecord): Promise<StockWarning> {
    if (record.warning) return record.warning;
    const items: StockWarning['items'] = [];
    for (const entry of record.snapshot) {
      const item = await this.inventory.item(scope.installation, entry.stockItemId, scope.transaction, true);
      if (!item) throw new Error('Consumption item unavailable');
      if (item.revision >= 9223372036854775807n) throw new QuantityError('STOCK_BALANCE_OVERFLOW');
      const delta = -parseQuantity(entry.amount, item.unit, false), balanceAfter = checkedBalance(item.amount + delta);
      const movement: MovementRecord = { id: randomUUID(), itemId: item.id, type: 'consumption', delta, balanceAfter, revision: item.revision + 1n,
        createdAt: new Date().toISOString(), actorId: scope.actorId, reason: null, countedQuantity: null, package: null, orderId, consumptionEvent: record.event };
      await this.inventory.appendMovement(scope.installation, movement, scope.transaction);
      if (balanceAfter < 0n) items.push({ stockItemId: item.id, name: item.name, balanceAfter: formatQuantity(balanceAfter) });
    }
    const warning = { items };
    await this.consumptions.setWarning(scope.installation, orderId, warning, scope.transaction);
    return warning;
  }
}
