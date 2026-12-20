import path from 'node:path';

export const LOCAL_STORAGE_ROOT = path.resolve(process.cwd(), 'storage', 'uploads');

export function detectSupportedImageMagic(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'image/gif';
  }
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return 'image/avif';
  }
  return null;
}

export function computeSavedPercent(originalBytes: number, optimizedBytes: number): number {
  if (originalBytes <= 0) return 0;
  const diff = originalBytes - optimizedBytes;
  if (diff <= 0) return 0;
  return Math.round((diff / originalBytes) * 100);
}

export function resolveSafeLocalUploadPath(segments: string[]): string | null {
  if (segments.length === 0 || segments.length > 6) return null;
  for (const seg of segments) {
    if (!/^[a-z0-9._-]+$/i.test(seg) || seg.includes('..')) {
      return null;
    }
  }
  const joined = path.resolve(LOCAL_STORAGE_ROOT, ...segments);
  if (!joined.startsWith(`${LOCAL_STORAGE_ROOT}${path.sep}`)) {
    return null;
  }
  return joined;
}
