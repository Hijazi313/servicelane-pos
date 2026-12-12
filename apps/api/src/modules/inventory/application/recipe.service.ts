import { Injectable } from '@nestjs/common';
import { AccessService, type AuthorizedScope, type Proof } from '../../authentication/public.js';
import { MenuIdentityService } from '../../menu/public.js';
import { OrderPreparationService } from '../../orders/public.js';
import type { TransactionContext } from '../../../infrastructure/database/transaction.js';
import { identifier, InventoryInputError, object } from '../domain/input.js';
import { checkedBalance, formatQuantity, parseQuantity } from '../domain/quantity.js';
import { InventoryStore, type InventoryScope } from './inventory-store.js';
import { RecipeStore, type Recipe, type RecipeKind } from './recipe-store.js';

export class RecipeError extends Error {
  constructor(readonly code: 'RECIPE_NOT_FOUND' | 'STALE_RECIPE' | 'RECIPE_REVISION_CAPACITY') { super(code); }
}
function recipeKind(value: unknown): RecipeKind {
  if (value !== 'variant' && value !== 'add-on') throw new InventoryInputError();
  return value;
}
@Injectable()
export class RecipeService {
  constructor(private readonly access: AccessService, private readonly recipes: RecipeStore, private readonly inventory: InventoryStore,
    private readonly menu: MenuIdentityService, private readonly orders: OrderPreparationService) {}
  private async known(scope: InventoryScope, kind: RecipeKind, id: string, sourceOrderId?: string, transaction?: TransactionContext): Promise<boolean> {
    if (await this.recipes.get(scope.businessId, kind, id, transaction)) return true;
    if (await this.menu.exists(scope.businessId, kind, id, transaction)) return true;
    return kind === 'add-on' && sourceOrderId !== undefined && this.orders.hasCapturedAddOn(scope, sourceOrderId, id, transaction);
  }
  async get(scope: InventoryScope, kindValue: unknown, idValue: unknown, sourceValue?: unknown) {
    const kind = recipeKind(kindValue), id = identifier(idValue), sourceOrderId = sourceValue === undefined ? undefined : identifier(sourceValue);
    const saved = await this.recipes.get(scope.businessId, kind, id);
    if (saved) return saved;
    if (!await this.known(scope, kind, id, sourceOrderId)) throw new RecipeError('RECIPE_NOT_FOUND');
    return { kind, id, state: 'missing', ingredients: [], revision: 0 };
  }
  async replace(proof: Proof, kindValue: unknown, idValue: unknown, value: unknown) {
    const kind = recipeKind(kindValue), id = identifier(idValue), body = object(value, ['state', 'ingredients', 'expectedRevision', 'sourceOrderId']);
    if ((body.state !== 'tracked' && body.state !== 'untracked') || !Array.isArray(body.ingredients) || body.ingredients.length > 100 ||
      (body.state === 'tracked' && body.ingredients.length === 0) || (body.state === 'untracked' && body.ingredients.length !== 0) ||
      typeof body.expectedRevision !== 'number' || !Number.isInteger(body.expectedRevision) || body.expectedRevision < 0 || body.expectedRevision > 2147483647) throw new InventoryInputError();
    const state = body.state, expectedRevision = body.expectedRevision, sourceOrderId = body.sourceOrderId === undefined ? undefined : identifier(body.sourceOrderId);
    const raw = body.ingredients.map(value => { const row = object(value, ['stockItemId', 'quantity']); return { stockItemId: identifier(row.stockItemId), quantity: row.quantity }; });
    if (new Set(raw.map(row => row.stockItemId)).size !== raw.length) throw new InventoryInputError();
    return this.access.runIdentified(proof, async (scope: AuthorizedScope) => {
      const context = scope.installation, tx = scope.transaction;
      if (!await this.known(context, kind, id, sourceOrderId, tx)) throw new RecipeError('RECIPE_NOT_FOUND');
      const before = await this.recipes.get(context.businessId, kind, id, tx);
      if ((before?.revision ?? 0) !== expectedRevision) throw new RecipeError('STALE_RECIPE');
      if (expectedRevision === 2147483647) throw new RecipeError('RECIPE_REVISION_CAPACITY');
      const ingredients = [];
      for (const row of raw) {
        const item = await this.inventory.item(context, row.stockItemId, tx);
        if (!item) throw new RecipeError('RECIPE_NOT_FOUND');
        ingredients.push({ stockItemId: row.stockItemId, quantity: formatQuantity(checkedBalance(parseQuantity(row.quantity, item.unit, false))) });
      }
      ingredients.sort((a, b) => a.stockItemId < b.stockItemId ? -1 : a.stockItemId > b.stockItemId ? 1 : 0);
      const result: Recipe = { kind, id, state, ingredients, revision: expectedRevision + 1 };
      if (!await this.recipes.save(context.businessId, result, expectedRevision, tx)) throw new RecipeError('STALE_RECIPE');
      return result;
    });
  }
}
