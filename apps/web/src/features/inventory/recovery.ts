import { HttpRequestError } from '../../shared/api/http-client.ts';

export function problemCode(error: unknown): string | undefined {
  if (!(error instanceof HttpRequestError) || typeof error.problem !== 'object' || error.problem === null || !('code' in error.problem)) return undefined;
  return typeof error.problem.code === 'string' ? error.problem.code : undefined;
}

// The server looks up a committed retry before checking the count revision.
export function staleCount(error: unknown): boolean {
  return error instanceof HttpRequestError && error.status === 409 && problemCode(error) === 'STALE_STOCK_COUNT';
}
