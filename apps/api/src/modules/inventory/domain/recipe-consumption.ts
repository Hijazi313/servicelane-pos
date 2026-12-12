import { checkedBalance, parseQuantity, type StockUnit } from './quantity.js';

export interface ResolvedIngredient {
  stockItemId: string;
  unit: StockUnit;
  quantity: string;
}

export interface ResolvedSelection {
  /** Number of captured components or add-ons represented by this recipe. */
  count: number;
  ingredients: readonly ResolvedIngredient[];
}

/** Sum captured recipe quantities in thousandths, without rounding or partial results. */
export function aggregateConsumption(selections: readonly ResolvedSelection[]): { stockItemId: string; amount: bigint }[] {
  const totals = new Map<string, bigint>();
  for (const selection of selections) {
    if (!Number.isSafeInteger(selection.count) || selection.count < 1) throw new Error('Invalid captured selection quantity');
    for (const ingredient of selection.ingredients) {
      const amount = checkedBalance(parseQuantity(ingredient.quantity, ingredient.unit, false) * BigInt(selection.count));
      totals.set(ingredient.stockItemId, checkedBalance((totals.get(ingredient.stockItemId) ?? 0n) + amount));
    }
  }
  return [...totals].sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
    .map(([stockItemId, amount]) => ({ stockItemId, amount }));
}
