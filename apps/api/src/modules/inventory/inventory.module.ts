import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { AuthenticationModule } from '../authentication/public.js';
import { InventoryCursor } from './application/inventory-cursor.js';
import { InventoryService } from './application/inventory.service.js';
import { InventoryStore } from './application/inventory-store.js';
import { InventoryController } from './http/inventory.controller.js';
import { readInventoryCursorKey } from './infrastructure/inventory-cursor-configuration.js';
import { PostgresInventoryStore } from './infrastructure/postgres-inventory-store.service.js';

@Module({ imports: [DatabaseModule, AuthenticationModule], controllers: [InventoryController], providers: [InventoryService,
  { provide: InventoryCursor, useFactory: () => new InventoryCursor(readInventoryCursorKey(process.env)) },
  { provide: InventoryStore, useClass: PostgresInventoryStore }] })
export class InventoryModule {}
