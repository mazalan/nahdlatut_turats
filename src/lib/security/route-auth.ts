import 'server-only';
import { NextResponse } from 'next/server';
import { ForbiddenError, MfaRequiredError, UnauthorizedError } from '@/lib/rbac';

function denied(message: string, status: 401 | 403, code?: string): NextResponse {
  // Both keys are set because existing clients read either `error` or `message`.
  return NextResponse.json({ ok: false, error: message, message, ...(code ? { code } : {}) }, { status });
}

/**
 * Maps auth/RBAC errors thrown by `requireAdminContext` / `requireMenuPermission` to
 * JSON responses for Route Handlers. Returns null for any other error so callers keep
 * their own handling.
 */
export function authErrorResponse(err: unknown): NextResponse | null {
  if (err instanceof UnauthorizedError) return denied('Autentikasi diperlukan.', 401);
  if (err instanceof MfaRequiredError) return denied(err.message, 403, 'MFA_REQUIRED');
  if (err instanceof ForbiddenError) return denied(err.message, 403);
  return null;
}
