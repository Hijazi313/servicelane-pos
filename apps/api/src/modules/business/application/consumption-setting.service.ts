import { Injectable } from '@nestjs/common';
import type { AuthorizedScope } from '../../authentication/public.js';
import { ConsumptionSettingError, settingInput, type ConsumptionSetting } from './consumption-setting.js';
import { ConsumptionSettingStore } from './consumption-setting-store.js';

@Injectable()
export class ConsumptionSettingService {
  constructor(private readonly store: ConsumptionSettingStore) {}
  get(scope: AuthorizedScope): Promise<ConsumptionSetting> { return this.store.get(scope.installation.businessId, scope.transaction); }
  read(businessId: string): Promise<ConsumptionSetting> { return this.store.get(businessId); }
  async replace(scope: AuthorizedScope, value: unknown): Promise<ConsumptionSetting> {
    const input = settingInput(value), before = await this.get(scope);
    if (before.revision !== input.expectedRevision) throw new ConsumptionSettingError('STALE_CONSUMPTION_SETTING');
    if (before.event === input.event) return before;
    if (before.revision === 2147483647) throw new ConsumptionSettingError('CONSUMPTION_SETTING_REVISION_CAPACITY');
    const after = { event: input.event, revision: before.revision + 1 };
    if (!await this.store.replace(scope.installation.businessId, before, after, scope.transaction)) throw new ConsumptionSettingError('STALE_CONSUMPTION_SETTING');
    return after;
  }
}
