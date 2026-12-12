import { Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../infrastructure/database/transaction.js';
import { MenuStore } from './menu-store.js';

@Injectable()
export class MenuIdentityService {
  constructor(private readonly store: MenuStore) {}
  async exists(businessId: string, kind: 'variant' | 'add-on', id: string, transaction?: TransactionContext): Promise<boolean> {
    const catalogue = await this.store.read(businessId, transaction);
    return catalogue.some(offering => offering.kind === 'item' && (kind === 'variant'
      ? offering.variants.some(variant => variant.id === id)
      : offering.addOnGroups.some(group => group.options.some(option => option.id === id))));
  }
}
