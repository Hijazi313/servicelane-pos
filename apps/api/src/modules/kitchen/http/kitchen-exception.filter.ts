import { ArgumentsHost, Catch, type ExceptionFilter } from '@nestjs/common';
import { HttpContractFilter } from '../../../infrastructure/http/http-contract.filter.js';
import { errorPolicy, httpProblem } from '../../../infrastructure/http/http-error-policy.js';
import { KitchenError, type KitchenErrorCode } from '../domain/preparation.js';
import { ConsumptionError, QuantityError } from '../../inventory/public.js';
const statuses: Record<KitchenErrorCode, 400 | 404 | 409 | 503> = {
  INVALID_KITCHEN_INPUT: 400, INVALID_KITCHEN_CURSOR: 400,
  TICKET_NOT_FOUND: 404, ORDER_NOT_FOUND: 404,
  STALE_TICKET: 409, TICKET_CAPACITY: 409, KITCHEN_UNAVAILABLE: 503,
};
@Catch(KitchenError, ConsumptionError, QuantityError)
export class KitchenExceptionFilter implements ExceptionFilter {
  catch(error: KitchenError | ConsumptionError | QuantityError, host: ArgumentsHost): void {
    // All Kitchen methods adopt this contract; Access/framework/unexpected errors
    // remain owned by the shared global filter.
    new HttpContractFilter({ catch: () => { throw error; } }, errorPolicy(failure => {
      if (failure instanceof ConsumptionError) return { ...httpProblem(409, failure.code),
        ...(failure.code === 'RECIPE_SETUP_REQUIRED' ? { details: { missing: failure.missing, hasMore: failure.hasMore } } : {}) };
      if (failure instanceof QuantityError) return httpProblem(409, 'STOCK_BALANCE_OVERFLOW');
      if (!(failure instanceof KitchenError)) return undefined;
      return { ...httpProblem(statuses[failure.code], failure.code),
        ...(failure.code === 'STALE_TICKET' && failure.current
          ? { details: { state: failure.current.state, revision: failure.current.revision } } : {}) };
    })).catch(error, host);
  }
}
