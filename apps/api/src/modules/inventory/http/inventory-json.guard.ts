import { Injectable, UnsupportedMediaTypeException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { AccessRequest } from '../../authentication/http/public.js';

@Injectable()
export class InventoryJsonGuard implements CanActivate {
  // Require the documented JSON media type before DTO body validation runs.
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AccessRequest>();
    const value = request.headers['content-type'];
    if (typeof value !== 'string' || !/^application\/json(?:\s*;.*)?$/i.test(value)) throw new UnsupportedMediaTypeException();
    return true;
  }
}
