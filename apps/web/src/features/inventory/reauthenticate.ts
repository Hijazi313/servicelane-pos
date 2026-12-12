import { login, logout, type Account } from '../access/public.ts';

// A pending stock request belongs to the staff member and business that created it.
export async function reauthenticate(expected: Account | undefined, username: string, password: string): Promise<void> {
  if (!expected?.id || !expected.businessId) throw new Error('identity-unavailable');
  const actual = await login(username, password);
  if (actual.id !== expected.id || actual.businessId !== expected.businessId || actual.passwordChangeRequired) {
    // A different or restricted session must not be used for this request.
    try { await logout(); } catch { /* The request stays locked regardless of logout outcome. */ }
    throw new Error('identity-mismatch');
  }
}
