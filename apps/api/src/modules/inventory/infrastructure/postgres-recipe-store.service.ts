import { Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { transactionDatabase, type TransactionContext } from '../../../infrastructure/database/transaction.js';
import { RecipeStore, type Recipe, type RecipeKind } from '../application/recipe-store.js';
import { inventoryRecipes } from './schema.js';

@Injectable()
export class PostgresRecipeStore extends RecipeStore {
  constructor(private readonly database: DatabaseService) { super(); }
  async get(businessId: string, kind: RecipeKind, id: string, transaction?: TransactionContext): Promise<Recipe | undefined> {
    const db = transaction ? transactionDatabase(transaction) : this.database.db;
    const [row] = await db.select().from(inventoryRecipes).where(and(eq(inventoryRecipes.businessId, businessId), eq(inventoryRecipes.kind, kind), eq(inventoryRecipes.selectionId, id)));
    if (!row) return undefined;
    if ((row.state !== 'tracked' && row.state !== 'untracked') || !Number.isInteger(row.revision) || row.revision < 1 || !Array.isArray(row.ingredients) || row.ingredients.length > 100) throw new Error('Invalid stored recipe');
    const ingredients = row.ingredients.map(ingredient => {
      if (!ingredient || typeof ingredient.stockItemId !== 'string' || typeof ingredient.quantity !== 'string') throw new Error('Invalid stored recipe');
      return { stockItemId: ingredient.stockItemId, quantity: ingredient.quantity };
    });
    return { kind, id, state: row.state, revision: row.revision, ingredients };
  }
  async save(businessId: string, value: Recipe, expectedRevision: number, transaction: TransactionContext): Promise<boolean> {
    const db = transactionDatabase(transaction);
    const { kind, id: selectionId, state, revision, ingredients } = value;
    const rows = expectedRevision === 0
      ? await db.insert(inventoryRecipes).values({ businessId, kind, selectionId, state, revision, ingredients }).onConflictDoNothing().returning({ id: inventoryRecipes.selectionId })
      : await db.update(inventoryRecipes).set({ state, revision, ingredients }).where(and(eq(inventoryRecipes.businessId, businessId), eq(inventoryRecipes.kind, kind), eq(inventoryRecipes.selectionId, selectionId), eq(inventoryRecipes.revision, expectedRevision))).returning({ id: inventoryRecipes.selectionId });
    return rows.length === 1;
  }
}
