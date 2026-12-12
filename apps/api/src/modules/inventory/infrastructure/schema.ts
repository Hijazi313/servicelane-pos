import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  foreignKey,
  uniqueIndex,
  jsonb,
  integer,
  pgTable,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const stockItems = pgTable(
  "inventory_items",
  {
    id: uuid("id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    unit: varchar("unit", { length: 8 }).notNull(),
  },
  (t) => [
    unique("inventory_item_business_id").on(t.businessId, t.id),
    uniqueIndex("inventory_item_names").on(t.businessId, sql`lower(${t.name})`),
    check("inventory_item_unit", sql`${t.unit} in ('g','kg','ml','l','each')`),
  ],
);
export const stockPackages = pgTable(
  "inventory_packages",
  {
    id: uuid("id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    itemId: uuid("item_id").notNull(),
    label: varchar("label", { length: 80 }).notNull(),
    factor: bigint("factor", { mode: "bigint" }).notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.businessId, t.itemId],
      foreignColumns: [stockItems.businessId, stockItems.id],
      name: "inventory_package_item",
    }),
    unique("inventory_package_scope_id").on(t.businessId, t.itemId, t.id),
    uniqueIndex("inventory_package_names").on(
      t.businessId,
      t.itemId,
      sql`lower(${t.label})`,
    ),
    check("inventory_package_factor_positive", sql`${t.factor} > 0`),
  ],
);
export const stockBalances = pgTable(
  "inventory_balances",
  {
    businessId: uuid("business_id").notNull(),
    branchId: uuid("branch_id").notNull(),
    itemId: uuid("item_id").notNull(),
    amount: bigint("amount", { mode: "bigint" }).notNull(),
    revision: bigint("revision", { mode: "bigint" }).notNull(),
  },
  (t) => [
    unique("inventory_balance_scope").on(t.businessId, t.branchId, t.itemId),
    foreignKey({
      columns: [t.businessId, t.itemId],
      foreignColumns: [stockItems.businessId, stockItems.id],
      name: "inventory_balance_item",
    }),
    check(
      "inventory_balance_range",
      sql`${t.amount} between -999999999999999 and 999999999999999`,
    ),
    check("inventory_balance_revision", sql`${t.revision} > 0`),
  ],
);
export const stockMovements = pgTable(
  "inventory_movements",
  {
    id: uuid("id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    branchId: uuid("branch_id").notNull(),
    itemId: uuid("item_id").notNull(),
    sequence: bigint("sequence", { mode: "bigint" }).notNull(),
    type: varchar("type", { length: 12 }).notNull(),
    delta: bigint("delta", { mode: "bigint" }).notNull(),
    balanceAfter: bigint("balance_after", { mode: "bigint" }).notNull(),
    actorId: uuid("actor_id").notNull(),
    createdAt: varchar("created_at", { length: 24 }).notNull(),
    reason: varchar("reason", { length: 500 }),
    countedQuantity: bigint("counted_quantity", { mode: "bigint" }),
    packageSnapshot: jsonb("package_snapshot").$type<{
      id: string;
      label: string;
      baseQuantity: string;
      count: string;
    }>(),
    orderId: uuid("order_id"),
    consumptionEvent: varchar("consumption_event", { length: 20 }),
  },
  (t) => [
    unique("inventory_movement_scope_sequence").on(
      t.businessId,
      t.branchId,
      t.itemId,
      t.sequence,
    ),
    foreignKey({
      columns: [t.businessId, t.branchId, t.itemId],
      foreignColumns: [
        stockBalances.businessId,
        stockBalances.branchId,
        stockBalances.itemId,
      ],
      name: "inventory_movement_balance",
    }),
    check(
      "inventory_movement_type",
      sql`${t.type} in ('opening','receipt','waste','count','consumption')`,
    ),
  ],
);

export const inventoryRecipes = pgTable('inventory_recipes', {
  businessId: uuid('business_id').notNull(),
  kind: varchar('kind', { length: 10 }).notNull(),
  selectionId: uuid('selection_id').notNull(),
  state: varchar('state', { length: 10 }).notNull(),
  revision: integer('revision').notNull(),
  ingredients: jsonb('ingredients').$type<{ stockItemId: string; quantity: string }[]>().notNull(),
}, t => [
  unique('inventory_recipe_identity').on(t.businessId, t.kind, t.selectionId),
  check('inventory_recipe_kind', sql`${t.kind} in ('variant', 'add-on')`),
  check('inventory_recipe_state', sql`${t.state} in ('tracked', 'untracked')`),
  check('inventory_recipe_revision', sql`${t.revision} > 0`),
]);

export const inventoryConsumptions = pgTable('inventory_consumptions', {
  businessId: uuid('business_id').notNull(),
  branchId: uuid('branch_id').notNull(),
  orderId: uuid('order_id').notNull(),
  event: varchar('event', { length: 20 }).notNull(),
  snapshot: jsonb('snapshot').$type<{ items: import('../application/consumption-store.js').ConsumptionSnapshot[]; recipes: import('../application/consumption-store.js').SnapshotRecipe[] }>().notNull(),
  warning: jsonb('warning').$type<{ items: { stockItemId: string; name: string; balanceAfter: string }[] }>(),
}, t => [
  unique('inventory_consumption_order').on(t.businessId, t.branchId, t.orderId),
  check('inventory_consumption_event', sql`${t.event} in ('dispatch', 'preparation-start')`),
]);
export const stockRetries = pgTable(
  "inventory_retries",
  {
    businessId: uuid("business_id").notNull(),
    operation: varchar("operation", { length: 50 }).notNull(),
    target: varchar("target", { length: 36 }).notNull(),
    key: uuid("key").notNull(),
    request: jsonb("request").notNull(),
    result: jsonb("result").notNull(),
  },
  (t) => [
    unique("inventory_retry_key").on(
      t.businessId,
      t.operation,
      t.target,
      t.key,
    ),
  ],
);
