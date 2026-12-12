import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { AuthenticationModule } from '../authentication/public.js';
import { BusinessModule } from '../business/public.js';
import { ConsumptionSettingController } from './http/consumption-setting.controller.js';
import { MenuModule } from '../menu/public.js';
import { OrdersModule } from '../orders/public.js';
import { RecipeController } from './http/recipe.controller.js';
import { RecipeService } from './application/recipe.service.js';
import { RecipeStore } from './application/recipe-store.js';
import { PostgresRecipeStore } from './infrastructure/postgres-recipe-store.service.js';
import { ConsumptionService } from './application/consumption.service.js';
import { ConsumptionStore } from './application/consumption-store.js';
import { PostgresConsumptionStore } from './infrastructure/postgres-consumption-store.service.js';
import { InventoryCursor } from './application/inventory-cursor.js';
import { InventoryService } from './application/inventory.service.js';
import { InventoryStore } from './application/inventory-store.js';
import { InventoryController } from './http/inventory.controller.js';
import { readInventoryCursorKey } from './infrastructure/inventory-cursor-configuration.js';
import { PostgresInventoryStore } from './infrastructure/postgres-inventory-store.service.js';

@Module({ imports: [DatabaseModule, AuthenticationModule, BusinessModule, MenuModule, OrdersModule], controllers: [InventoryController, ConsumptionSettingController, RecipeController], exports: [ConsumptionService], providers: [InventoryService, RecipeService, ConsumptionService, { provide: ConsumptionStore, useClass: PostgresConsumptionStore }, { provide: RecipeStore, useClass: PostgresRecipeStore },
  { provide: InventoryCursor, useFactory: () => new InventoryCursor(readInventoryCursorKey(process.env)) },
  { provide: InventoryStore, useClass: PostgresInventoryStore }] })
export class InventoryModule {}
