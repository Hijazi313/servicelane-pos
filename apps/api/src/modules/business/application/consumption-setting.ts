export type ConsumptionEvent = 'dispatch' | 'preparation-start';
export interface ConsumptionSetting { event: ConsumptionEvent; revision: number }

export class ConsumptionSettingError extends Error {
  constructor(readonly code: 'INVALID_CONSUMPTION_SETTING' | 'STALE_CONSUMPTION_SETTING' | 'CONSUMPTION_SETTING_REVISION_CAPACITY') { super(code); }
}

export function settingInput(value: unknown): { event: ConsumptionEvent; expectedRevision: number } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ConsumptionSettingError('INVALID_CONSUMPTION_SETTING');
  const row = Object.fromEntries(Object.entries(value));
  if (Object.keys(row).some(key => key !== 'event' && key !== 'expectedRevision') ||
    (row.event !== 'dispatch' && row.event !== 'preparation-start') ||
    typeof row.expectedRevision !== 'number' || !Number.isInteger(row.expectedRevision) || row.expectedRevision < 0 || row.expectedRevision > 2147483647) {
    throw new ConsumptionSettingError('INVALID_CONSUMPTION_SETTING');
  }
  return { event: row.event, expectedRevision: row.expectedRevision };
}
