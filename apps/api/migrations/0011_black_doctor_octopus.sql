CREATE TABLE "business_consumption_settings" (
	"business_id" uuid PRIMARY KEY NOT NULL,
	"event" varchar(20) NOT NULL,
	"revision" integer NOT NULL,
	CONSTRAINT "business_consumption_event" CHECK ("business_consumption_settings"."event" in ('dispatch', 'preparation-start')),
	CONSTRAINT "business_consumption_revision" CHECK ("business_consumption_settings"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "inventory_consumptions" (
	"business_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"event" varchar(20) NOT NULL,
	"snapshot" jsonb NOT NULL,
	"warning" jsonb,
	CONSTRAINT "inventory_consumption_order" UNIQUE("business_id","branch_id","order_id"),
	CONSTRAINT "inventory_consumption_event" CHECK ("inventory_consumptions"."event" in ('dispatch', 'preparation-start'))
);
--> statement-breakpoint
CREATE TABLE "inventory_recipes" (
	"business_id" uuid NOT NULL,
	"kind" varchar(10) NOT NULL,
	"selection_id" uuid NOT NULL,
	"state" varchar(10) NOT NULL,
	"revision" integer NOT NULL,
	"ingredients" jsonb NOT NULL,
	CONSTRAINT "inventory_recipe_identity" UNIQUE("business_id","kind","selection_id"),
	CONSTRAINT "inventory_recipe_kind" CHECK ("inventory_recipes"."kind" in ('variant', 'add-on')),
	CONSTRAINT "inventory_recipe_state" CHECK ("inventory_recipes"."state" in ('tracked', 'untracked')),
	CONSTRAINT "inventory_recipe_revision" CHECK ("inventory_recipes"."revision" > 0)
);
--> statement-breakpoint
ALTER TABLE "inventory_movements" DROP CONSTRAINT "inventory_movement_type";--> statement-breakpoint
ALTER TABLE "captured_orders" ADD COLUMN "consumption_event" varchar(20);--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD COLUMN "order_id" uuid;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD COLUMN "consumption_event" varchar(20);--> statement-breakpoint
ALTER TABLE "business_consumption_settings" ADD CONSTRAINT "business_consumption_settings_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "captured_orders" ADD CONSTRAINT "captured_order_consumption_event" CHECK ("captured_orders"."consumption_event" is null or "captured_orders"."consumption_event" in ('dispatch', 'preparation-start'));--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movement_type" CHECK ("inventory_movements"."type" in ('opening','receipt','waste','count','consumption'));