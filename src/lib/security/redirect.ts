const ALLOWED_NEXT_PREFIXES = [
  '/admin',
  '/kontributor',
  '/kitab',
  '/kitab-nusantara',
  '/wacana',
  '/ulama',
  '/pustaka',
] as const;

/**
 * Validates post-login redirect target strictly against same-origin allow-listed
 * internal paths to eliminate Open Redirect vulnerabilities (OWASP A01).
 */
export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = '/admin',
): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (/[\r\n\0]/.test(trimmed)) return fallback;

  // Reject protocol-like strings inside path or query
  const pathOnly = trimmed.split(/[?#]/, 1)[0] ?? '';
  if (pathOnly.includes(':')) return fallback;

  const isAllowed = ALLOWED_NEXT_PREFIXES.some(
    (prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`),
  );

  return isAllowed ? trimmed : fallback;
}
