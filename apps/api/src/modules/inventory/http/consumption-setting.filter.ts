import { ArgumentsHost, Catch, type ExceptionFilter } from '@nestjs/common';
import { ConsumptionSettingError } from '../../business/public.js';
import { HttpContractFilter } from '../../../infrastructure/http/http-contract.filter.js';
import { errorPolicy, httpProblem } from '../../../infrastructure/http/http-error-policy.js';

@Catch(ConsumptionSettingError)
export class ConsumptionSettingFilter implements ExceptionFilter {
  catch(error: ConsumptionSettingError, host: ArgumentsHost): void {
    new HttpContractFilter({ catch: () => { throw error; } }, errorPolicy(failure => {
      if (!(failure instanceof ConsumptionSettingError)) return undefined;
      return httpProblem(failure.code === 'INVALID_CONSUMPTION_SETTING' ? 400 : 409, failure.code);
    })).catch(error, host);
  }
}
