import { Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { transactionDatabase, type TransactionContext } from '../../../infrastructure/database/transaction.js';
import { ConsumptionSettingStore } from '../application/consumption-setting-store.js';
import type { ConsumptionSetting } from '../application/consumption-setting.js';
import { businessConsumptionSettings } from './schema.js';

@Injectable()
export class PostgresConsumptionSettingStore extends ConsumptionSettingStore {
  constructor(private readonly database: DatabaseService) { super(); }
  async get(businessId: string, transaction?: TransactionContext): Promise<ConsumptionSetting> {
    const db = transaction ? transactionDatabase(transaction) : this.database.db;
    const [row] = await db.select().from(businessConsumptionSettings).where(eq(businessConsumptionSettings.businessId, businessId));
    if (!row) return { event: 'dispatch', revision: 0 };
    if ((row.event !== 'dispatch' && row.event !== 'preparation-start') || !Number.isInteger(row.revision) || row.revision < 1) throw new Error('Invalid stored consumption setting');
    return { event: row.event, revision: row.revision };
  }
  async replace(businessId: string, before: ConsumptionSetting, after: ConsumptionSetting, transaction: TransactionContext): Promise<boolean> {
    const db = transactionDatabase(transaction);
    const rows = before.revision === 0
      ? await db.insert(businessConsumptionSettings).values({ businessId, ...after }).onConflictDoNothing().returning({ id: businessConsumptionSettings.businessId })
      : await db.update(businessConsumptionSettings).set(after).where(and(eq(businessConsumptionSettings.businessId, businessId), eq(businessConsumptionSettings.revision, before.revision))).returning({ id: businessConsumptionSettings.businessId });
    return rows.length === 1;
  }
}
