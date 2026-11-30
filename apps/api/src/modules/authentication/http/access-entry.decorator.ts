import { SetMetadata } from '@nestjs/common';

export const AccessEntry = (policy: 'public' | 'staff' | 'staff-read-context' | 'administrator' | 'restricted' | 'health') => SetMetadata('access-entry', policy);
