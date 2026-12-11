import { ConfigurationError } from '../../../infrastructure/configuration.js';

// Reuse the installation's stable cursor key with inventory-specific HMAC domain separation.
export function readInventoryCursorKey(env: NodeJS.ProcessEnv): Buffer {
  const value = env.ORDER_CURSOR_SIGNING_KEY;
  if (!value || !/^[0-9a-fA-F]{64}$/.test(value)) throw new ConfigurationError('ORDER_CURSOR_SIGNING_KEY must be a 32-byte random key encoded as 64 hexadecimal characters');
  return Buffer.from(value, 'hex');
}
