import { Module } from "@nestjs/common";
import { DatabaseModule } from "../../infrastructure/database/database.module.js";
import { AuthenticationModule } from "../authentication/public.js";
import { MenuModule } from "../menu/public.js";
import { BusinessModule } from "../business/public.js";
import { OrderFinancialService } from "./application/order-financial.service.js";
import { OrderPreparationService } from "./application/order-preparation.service.js";
import { OrderListCursor } from "./application/order-list-cursor.js";
import { readOrderCursorKey } from "./infrastructure/order-cursor-configuration.js";
import { OrdersService } from "./application/orders.service.js";
import { OrderStore } from "./application/order-store.js";
import { PostgresOrderStore } from "./infrastructure/postgres-order-store.service.js";
import { OrdersController } from "./http/orders.controller.js";
@Module({
  imports: [DatabaseModule, AuthenticationModule, MenuModule, BusinessModule],
  controllers: [OrdersController],
  exports: [OrderPreparationService, OrderFinancialService],
  providers: [
    OrderPreparationService,
    OrderFinancialService,
    { provide: OrderListCursor, useFactory: () => new OrderListCursor(readOrderCursorKey(process.env)) },
    OrdersService,
    { provide: OrderStore, useClass: PostgresOrderStore },
  ],
})
export class OrdersModule {}
