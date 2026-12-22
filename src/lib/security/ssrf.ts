import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export interface SsrfValidationResult {
  safe: boolean;
  normalizedUrl?: string;
  reason?: string;
}

function isPrivateOrBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a = -1, b = -1] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT / Tailscale (100.64.0.0/10)
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && parts[2] === 0) return true; // IETF protocol assignments
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking (198.18.0.0/15)
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateOrBlockedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::' || lower === '::1') return true;
  if (lower.startsWith('fe80:')) return true; // link-local
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // unique local
  if (lower.startsWith('64:ff9b:')) return true; // NAT64 can reach IPv4 internals
  if (lower.startsWith('::ffff:')) {
    return isPrivateOrBlockedIpv4(lower.slice(7));
  }
  return false;
}

export function isBlockedIpAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return isPrivateOrBlockedIpv4(ip);
  if (family === 6) return isPrivateOrBlockedIpv6(ip);
  return true;
}

export function validateAiBaseUrl(rawUrl: string): SsrfValidationResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { safe: false, reason: 'Format Base URL tidak valid.' };
  }

  if (parsed.protocol !== 'https:') {
    return { safe: false, reason: 'Base URL wajib menggunakan protokol HTTPS.' };
  }

  if (parsed.username || parsed.password) {
    return { safe: false, reason: 'Base URL tidak boleh memuat kredensial embedded.' };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return { safe: false, reason: 'Host lokal/internal diblokir (proteksi SSRF).' };
  }

  if (isIP(hostname) !== 0 && isBlockedIpAddress(hostname)) {
    return { safe: false, reason: 'Alamat IP privat/loopback/metadata diblokir (proteksi SSRF).' };
  }

  const normalized = parsed.toString().replace(/\/+$/, '');
  return { safe: true, normalizedUrl: normalized };
}

export async function assertSafeResolvedHost(rawUrl: string): Promise<string> {
  const check = validateAiBaseUrl(rawUrl);
  if (!check.safe || !check.normalizedUrl) {
    throw new Error(check.reason ?? 'Base URL ditolak oleh proteksi SSRF.');
  }

  const parsed = new URL(check.normalizedUrl);
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (isIP(hostname) === 0) {
    const records = await lookup(hostname, { all: true });
    if (records.length === 0) {
      throw new Error('Hostname AI provider tidak dapat diresolusi.');
    }
    for (const record of records) {
      if (isBlockedIpAddress(record.address)) {
        throw new Error('Hostname mengarah ke IP privat/internal yang diblokir (proteksi SSRF).');
      }
    }
  }

  return check.normalizedUrl;
}
