import { normalizeArabicSearch } from '@/lib/arabic';

export type SupportedArchiveMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/gif'
  | 'image/avif'
  | 'image/tiff'
  | 'image/heic'
  | 'application/pdf';

export interface DetectedArchiveFormat {
  mimeType: SupportedArchiveMime;
  ext: string;
  kind: 'image' | 'pdf';
}

const HEIF_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heif']);
const AVIF_BRANDS = new Set(['avif', 'avis']);

export function detectArchiveMagicBytes(bytes: Uint8Array): DetectedArchiveFormat | null {
  if (bytes.length < 12) return null;

  // PDF: %PDF-
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return { mimeType: 'application/pdf', ext: 'pdf', kind: 'pdf' };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg', kind: 'image' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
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
    return { mimeType: 'image/png', ext: 'png', kind: 'image' };
  }

  // WebP: RIFF....WEBP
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
    return { mimeType: 'image/webp', ext: 'webp', kind: 'image' };
  }

  // GIF: GIF87a / GIF89a
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { mimeType: 'image/gif', ext: 'gif', kind: 'image' };
  }

  // TIFF: little-endian II*\0 or big-endian MM\0*
  if (
    (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
    (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a)
  ) {
    return { mimeType: 'image/tiff', ext: 'tiff', kind: 'image' };
  }

  // ISO BMFF (ftyp): AVIF / HEIC
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(
      bytes[8] ?? 0,
      bytes[9] ?? 0,
      bytes[10] ?? 0,
      bytes[11] ?? 0,
    ).toLowerCase();
    if (AVIF_BRANDS.has(brand)) {
      return { mimeType: 'image/avif', ext: 'avif', kind: 'image' };
    }
    if (HEIF_BRANDS.has(brand)) {
      return { mimeType: 'image/heic', ext: 'heic', kind: 'image' };
    }
  }

  return null;
}

export function sanitizeArchiveFileName(fileName: string): string {
  const cleaned = fileName
    .replace(/[\r\n\t\0]/g, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim()
    .slice(0, 140);
  return cleaned || 'temuan-arsip';
}

export function titleFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');
  const spaced = withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (spaced || 'Temuan Tanpa Judul').slice(0, 160);
}

export function buildArchiveSearchText(parts: {
  title?: string | null;
  description?: string | null;
  originalFileName?: string | null;
  collectorName?: string | null;
  estimatedPeriod?: string | null;
  tags?: readonly string[];
  folderName?: string | null;
  ownerName?: string | null;
}): string {
  const raw = [
    parts.title ?? '',
    parts.description ?? '',
    parts.originalFileName ?? '',
    parts.collectorName ?? '',
    parts.estimatedPeriod ?? '',
    ...(parts.tags ?? []),
    parts.folderName ?? '',
    parts.ownerName ?? '',
  ]
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  return `${raw.toLowerCase()} ${normalizeArabicSearch(raw)}`.trim().slice(0, 4000);
}

export function formatArchiveBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export interface ArchiveAccessActor {
  userId: string;
  roleId: string | null;
  roleLevel: number;
  isSuperAdmin: boolean;
}

export interface ArchiveAccessResource {
  ownerId: string;
  visibility: 'private' | 'team' | 'role_level' | 'shared';
  minRoleLevel: number | null;
  shares?: readonly {
    subjectType: 'user' | 'role';
    subjectId: string;
    permission: 'view' | 'download' | 'edit';
  }[];
}

export function canAccessArchiveResource(
  actor: ArchiveAccessActor,
  resource: ArchiveAccessResource,
  teamMinRoleLevel: number,
  action: 'view' | 'download' | 'edit' | 'delete' | 'share',
): boolean {
  if (actor.isSuperAdmin || actor.roleLevel >= 100) return true;
  if (resource.ownerId === actor.userId) return true;

  // Only owner or Super Admin can delete/share items belonging to others (Admins >= 80 may moderate team items)
  const isHighAdmin = actor.roleLevel >= 80;
  if (action === 'delete' || action === 'share') {
    return isHighAdmin && resource.visibility !== 'private';
  }

  // Check explicit granular shares first
  const shares = resource.shares ?? [];
  let maxGrantedLevel = 0; // 1=view, 2=download, 3=edit
  for (const s of shares) {
    const matchesUser = s.subjectType === 'user' && s.subjectId === actor.userId;
    const matchesRole = s.subjectType === 'role' && actor.roleId !== null && s.subjectId === actor.roleId;
    if (!matchesUser && !matchesRole) continue;
    const permRank = s.permission === 'edit' ? 3 : s.permission === 'download' ? 2 : 1;
    if (permRank > maxGrantedLevel) maxGrantedLevel = permRank;
  }

  if (action === 'view' && maxGrantedLevel >= 1) return true;
  if (action === 'download' && maxGrantedLevel >= 2) return true;
  if (action === 'edit' && maxGrantedLevel >= 3) return true;

  // Visibility tier checks
  if (resource.visibility === 'private') {
    return false;
  }

  if (resource.visibility === 'team') {
    // Only Tim Nahdlatut Turats (roleLevel >= teamMinRoleLevel; excludes general contributors!)
    if (actor.roleLevel < teamMinRoleLevel) return false;
    if (action === 'view') return true;
    if (action === 'download') return actor.roleLevel >= teamMinRoleLevel;
    if (action === 'edit') return isHighAdmin;
  }

  if (resource.visibility === 'role_level') {
    const reqLevel = resource.minRoleLevel ?? teamMinRoleLevel;
    if (actor.roleLevel < reqLevel) return false;
    if (action === 'view') return true;
    if (action === 'download') return actor.roleLevel >= reqLevel;
    if (action === 'edit') return isHighAdmin;
  }

  return false;
}
