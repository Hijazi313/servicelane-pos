import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { DisplaySettingsService } from './application/display-settings.service.js';
import { DisplayStore } from './application/display-store.js';
import { PostgresDisplayStore } from './infrastructure/postgres-display-store.service.js';
import { BusinessService } from './infrastructure/business.service.js';
import { ConsumptionSettingService } from './application/consumption-setting.service.js';
import { ConsumptionSettingStore } from './application/consumption-setting-store.js';
import { PostgresConsumptionSettingStore } from './infrastructure/postgres-consumption-setting-store.service.js';

@Module({ imports: [DatabaseModule], providers: [BusinessService, DisplaySettingsService, ConsumptionSettingService, { provide: ConsumptionSettingStore, useClass: PostgresConsumptionSettingStore }, { provide: DisplayStore, useClass: PostgresDisplayStore }], exports: [BusinessService, DisplaySettingsService, ConsumptionSettingService] })
export class BusinessModule {}
