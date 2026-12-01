CREATE SEQUENCE "captured_orders_order_number_seq";
--> statement-breakpoint
ALTER TABLE "captured_orders" ADD COLUMN "order_number" bigint;
--> statement-breakpoint
WITH numbered AS (
  SELECT id, row_number() OVER (ORDER BY snapshot->>'createdAt', id) AS number FROM captured_orders
)
UPDATE captured_orders AS orders SET order_number = numbered.number FROM numbered WHERE orders.id = numbered.id;
--> statement-breakpoint
SELECT setval('captured_orders_order_number_seq', COALESCE(MAX(order_number), 1), COUNT(*) > 0) FROM captured_orders;
--> statement-breakpoint
ALTER TABLE "captured_orders" ALTER COLUMN "order_number" SET DEFAULT nextval('captured_orders_order_number_seq'), ALTER COLUMN "order_number" SET NOT NULL;
--> statement-breakpoint
ALTER SEQUENCE "captured_orders_order_number_seq" OWNED BY "captured_orders"."order_number";
--> statement-breakpoint
ALTER TABLE "captured_orders" ADD CONSTRAINT "captured_orders_order_number_unique" UNIQUE("order_number");
--> statement-breakpoint
ALTER TABLE "kitchen_tickets" ADD COLUMN "order_number" bigint;
--> statement-breakpoint
UPDATE kitchen_tickets AS tickets SET order_number = orders.order_number FROM captured_orders AS orders
WHERE tickets.order_id = orders.id AND tickets.business_id = orders.business_id AND tickets.branch_id = orders.branch_id;
--> statement-breakpoint
ALTER TABLE "kitchen_tickets" ALTER COLUMN "order_number" SET NOT NULL;
