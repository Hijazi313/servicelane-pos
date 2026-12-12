import type { TransactionContext } from '../../../infrastructure/database/transaction.js';
export type RecipeKind = 'variant' | 'add-on';
export interface Recipe { kind: RecipeKind; id: string; state: 'tracked' | 'untracked'; ingredients: { stockItemId: string; quantity: string }[]; revision: number }
export abstract class RecipeStore {
  abstract get(businessId: string, kind: RecipeKind, id: string, transaction?: TransactionContext): Promise<Recipe | undefined>;
  abstract save(businessId: string, value: Recipe, expectedRevision: number, transaction: TransactionContext): Promise<boolean>;
}
