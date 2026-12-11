import { ArgumentsHost, Catch, type ExceptionFilter } from '@nestjs/common';
import { HttpContractFilter } from '../../../infrastructure/http/http-contract.filter.js';
import { errorPolicy, httpProblem } from '../../../infrastructure/http/http-error-policy.js';
import { InventoryInputError } from '../domain/input.js';
import { InventoryError, type InventoryErrorCode } from '../domain/inventory-error.js';
import { QuantityError, StaleCountError } from '../domain/quantity.js';
import { InventoryCursorError } from '../application/inventory-cursor.js';

const status: Record<InventoryErrorCode, 404 | 409> = {
  INVENTORY_ITEM_NOT_FOUND: 404, INVENTORY_PACKAGE_NOT_FOUND: 404, INVENTORY_MOVEMENT_NOT_FOUND: 404,
  DUPLICATE_STOCK_ITEM: 409, DUPLICATE_STOCK_PACKAGE: 409, PACKAGE_LIMIT_REACHED: 409, IDEMPOTENCY_CONFLICT: 409,
};
@Catch(InventoryError, InventoryInputError, QuantityError, StaleCountError, InventoryCursorError)
export class InventoryExceptionFilter implements ExceptionFilter {
  // Map inventory outcomes to safe problems while preserving shared error handling.
  catch(error: InventoryError | InventoryInputError | QuantityError | StaleCountError | InventoryCursorError, host: ArgumentsHost): void {
    new HttpContractFilter({ catch: () => { throw error; } }, errorPolicy(failure => {
      if (failure instanceof InventoryError) return httpProblem(status[failure.code], failure.code);
      if (failure instanceof QuantityError) return httpProblem(failure.code === 'INVALID_QUANTITY' ? 400 : 409, failure.code);
      if (failure instanceof StaleCountError) return httpProblem(409, 'STALE_STOCK_COUNT');
      if (failure instanceof InventoryInputError) return httpProblem(400, 'INVALID_INVENTORY_INPUT');
      if (failure instanceof InventoryCursorError) return httpProblem(400, 'INVALID_INVENTORY_CURSOR');
      return undefined;
    })).catch(error, host);
  }
}
