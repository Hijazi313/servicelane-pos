import { request, write } from "../../shared/api/http-client.ts";

export type Package = { id: string; label: string; baseQuantity: string };
export type Item = {
  id: string;
  name: string;
  unit: string;
  balance: string;
  revision: string;
  negativeBalance: boolean;
  packages: Package[];
};
export type Movement = {
  id: string;
  type: string;
  delta: string;
  balanceAfter: string;
  revision: string;
  createdAt: string;
  actorId: string;
  reason: string | null;
  countedQuantity: string | null;
  package: (Package & { count: string }) | null;
};
export type Action = { path: string; body: object; key: string };
function record(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function pack(v: unknown): v is Package {
  return (
    record(v) &&
    typeof v.id === "string" &&
    typeof v.label === "string" &&
    typeof v.baseQuantity === "string"
  );
}
function item(v: unknown): v is Item {
  return (
    record(v) &&
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    typeof v.unit === "string" &&
    typeof v.balance === "string" &&
    typeof v.revision === "string" &&
    typeof v.negativeBalance === "boolean" &&
    Array.isArray(v.packages) &&
    v.packages.every(pack)
  );
}
function movement(v: unknown): v is Movement {
  return (
    record(v) &&
    typeof v.id === "string" &&
    typeof v.type === "string" &&
    typeof v.delta === "string" &&
    typeof v.balanceAfter === "string" &&
    typeof v.revision === "string" &&
    typeof v.createdAt === "string" &&
    typeof v.actorId === "string" &&
    (v.reason === null || typeof v.reason === "string") &&
    (v.countedQuantity === null || typeof v.countedQuantity === "string") &&
    (v.package === null ||
      (pack(v.package) &&
        "count" in v.package &&
        typeof v.package.count === "string"))
  );
}
function data(v: unknown): unknown {
  if (!record(v) || !("data" in v))
    throw new Error("Unexpected inventory response");
  return v.data;
}
async function page<T>(
  path: string,
  valid: (v: unknown) => v is T,
): Promise<{ rows: T[]; next: string | null }> {
  const response = await request(path);
  if (
    !record(response) ||
    !Array.isArray(response.data) ||
    !response.data.every(valid) ||
    !record(response.meta) ||
    !record(response.meta.page) ||
    !(
      response.meta.page.nextCursor === null ||
      typeof response.meta.page.nextCursor === "string"
    )
  )
    throw new Error("Unexpected inventory page");
  return { rows: response.data, next: response.meta.page.nextCursor };
}
export function items(cursor?: string) {
  return page(
    `inventory/stock-items?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
    item,
  );
}
export function movements(id: string, cursor?: string) {
  return page(
    `inventory/stock-items/${id}/movements?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
    movement,
  );
}
export async function itemDetail(id: string): Promise<Item> {
  const result = data(await request(`inventory/stock-items/${id}`));
  if (!item(result)) throw new Error("Unexpected inventory item");
  return result;
}
export async function submit(action: Action): Promise<void> {
  const result = data(
    await write(action.path, "POST", action.body, {
      "Idempotency-Key": action.key,
    }),
  );
  if (
    action.path.endsWith("/movements")
      ? !movement(result)
      : action.path.endsWith("/packages")
        ? !pack(result)
        : !item(result)
  )
    throw new Error("Unexpected inventory result");
}
