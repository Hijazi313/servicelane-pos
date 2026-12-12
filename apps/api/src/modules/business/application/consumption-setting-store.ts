import type { TransactionContext } from '../../../infrastructure/database/transaction.js';
import type { ConsumptionSetting } from './consumption-setting.js';

export abstract class ConsumptionSettingStore {
  abstract get(businessId: string, transaction?: TransactionContext): Promise<ConsumptionSetting>;
  abstract replace(businessId: string, before: ConsumptionSetting, after: ConsumptionSetting, transaction: TransactionContext): Promise<boolean>;
}
