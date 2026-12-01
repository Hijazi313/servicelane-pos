import { SetMetadata } from '@nestjs/common';

export const AccessEntry = (policy: 'public' | 'staff' | 'identity-read' | 'staff-read-context' | 'administrator-read-context' | 'administrator-operation' | 'administrator' | 'restricted' | 'health') => SetMetadata('access-entry', policy);
