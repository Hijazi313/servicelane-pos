CREATE TABLE "inventory_balances" (
	"business_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"revision" bigint NOT NULL,
	CONSTRAINT "inventory_balance_scope" UNIQUE("business_id","branch_id","item_id"),
	CONSTRAINT "inventory_balance_range" CHECK ("inventory_balances"."amount" between -999999999999999 and 999999999999999),
	CONSTRAINT "inventory_balance_revision" CHECK ("inventory_balances"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "inventory_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"business_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"unit" varchar(8) NOT NULL,
	CONSTRAINT "inventory_item_business_id" UNIQUE("business_id","id"),
	CONSTRAINT "inventory_item_unit" CHECK ("inventory_items"."unit" in ('g','kg','ml','l','each'))
);
--> statement-breakpoint
CREATE TABLE "inventory_movements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"business_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"sequence" bigint NOT NULL,
	"type" varchar(12) NOT NULL,
	"delta" bigint NOT NULL,
	"balance_after" bigint NOT NULL,
	"actor_id" uuid NOT NULL,
	"created_at" varchar(24) NOT NULL,
	"reason" varchar(500),
	"counted_quantity" bigint,
	"package_snapshot" jsonb,
	CONSTRAINT "inventory_movement_scope_sequence" UNIQUE("business_id","branch_id","item_id","sequence"),
	CONSTRAINT "inventory_movement_type" CHECK ("inventory_movements"."type" in ('opening','receipt','waste','count'))
);
--> statement-breakpoint
CREATE TABLE "inventory_packages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"business_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"label" varchar(80) NOT NULL,
	"factor" bigint NOT NULL,
	CONSTRAINT "inventory_package_scope_id" UNIQUE("business_id","item_id","id"),
	CONSTRAINT "inventory_package_factor_positive" CHECK ("inventory_packages"."factor" > 0)
);
--> statement-breakpoint
CREATE TABLE "inventory_retries" (
	"business_id" uuid NOT NULL,
	"operation" varchar(50) NOT NULL,
	"target" varchar(36) NOT NULL,
	"key" uuid NOT NULL,
	"request" jsonb NOT NULL,
	"result" jsonb NOT NULL,
	CONSTRAINT "inventory_retry_key" UNIQUE("business_id","operation","target","key")
);
--> statement-breakpoint
ALTER TABLE "inventory_balances" ADD CONSTRAINT "inventory_balance_item" FOREIGN KEY ("business_id","item_id") REFERENCES "public"."inventory_items"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movement_balance" FOREIGN KEY ("business_id","branch_id","item_id") REFERENCES "public"."inventory_balances"("business_id","branch_id","item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_packages" ADD CONSTRAINT "inventory_package_item" FOREIGN KEY ("business_id","item_id") REFERENCES "public"."inventory_items"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_item_names" ON "inventory_items" USING btree ("business_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_package_names" ON "inventory_packages" USING btree ("business_id","item_id",lower("label"));--> statement-breakpoint
-- Cross-module ownership constraints are kept in migration SQL to avoid importing Business persistence code.
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_business" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id");
--> statement-breakpoint
ALTER TABLE "inventory_balances" ADD CONSTRAINT "inventory_balance_branch" FOREIGN KEY ("business_id", "branch_id") REFERENCES "public"."branches"("business_id", "id");
