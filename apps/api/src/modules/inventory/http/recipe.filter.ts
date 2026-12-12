import { ArgumentsHost, Catch, type ExceptionFilter } from '@nestjs/common';
import { HttpContractFilter } from '../../../infrastructure/http/http-contract.filter.js';
import { errorPolicy, httpProblem } from '../../../infrastructure/http/http-error-policy.js';
import { InventoryInputError } from '../domain/input.js';
import { QuantityError } from '../domain/quantity.js';
import { RecipeError } from '../application/recipe.service.js';
@Catch(RecipeError, InventoryInputError, QuantityError)
export class RecipeFilter implements ExceptionFilter {
  catch(error: RecipeError | InventoryInputError | QuantityError, host: ArgumentsHost): void {
    new HttpContractFilter({ catch: () => { throw error; } }, errorPolicy(failure => {
      if (failure instanceof RecipeError) return httpProblem(failure.code === 'RECIPE_NOT_FOUND' ? 404 : 409, failure.code);
      if (failure instanceof InventoryInputError || (failure instanceof QuantityError && failure.code === 'INVALID_QUANTITY')) return {
        ...httpProblem(400, 'VALIDATION_FAILED'), errors: [{ location: 'body', field: '', code: 'INVALID_VALUE' }],
      };
      if (failure instanceof QuantityError) return httpProblem(409, failure.code);
      return undefined;
    })).catch(error, host);
  }
}
