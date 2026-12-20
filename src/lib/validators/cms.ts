import { z } from 'zod';

export const RESERVED_PAGE_SLUGS = new Set([
  'admin',
  'api',
  'wacana',
  'ulama',
  'pustaka',
  'inventaris',
  'turats-center',
  'agenda',
  'tim',
  'peta-sanad',
  'store',
  'kitab',
  'kontributor',
  'login',
  'sitemap',
  'robots',
  'manifest',
  '_next',
]);

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isReservedSlug(slug: string): boolean {
  return RESERVED_PAGE_SLUGS.has(slug.trim().toLowerCase());
}

export function slugifyTitle(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120);
}

const optionalHttpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) => v === '' || v.startsWith('https://') || (v.startsWith('/') && !v.startsWith('//')),
    'URL harus diawali https:// atau path relatif /',
  )
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

const jsonRecordSchema = z.record(z.string(), z.unknown()).nullable().optional();

export const postSaveSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  title: z.string().trim().min(4, 'Judul minimal 4 karakter').max(220),
  slug: z
    .string()
    .trim()
    .min(3, 'Slug minimal 3 karakter')
    .max(140)
    .regex(slugPattern, 'Slug hanya huruf kecil, angka, dan tanda hubung'),
  categoryId: z.string().trim().min(1, 'Kategori wajib dipilih').max(120),
  excerpt: z.string().trim().min(10, 'Ringkasan minimal 10 karakter').max(500),
  bodyHtml: z.string().max(500_000),
  bodyJson: jsonRecordSchema,
  coverKey: optionalHttpsUrl,
  status: z.enum(['draft', 'review', 'revision', 'scheduled', 'published']),
  isFeatured: z.boolean().default(false),
  scheduledAt: z.string().trim().optional().nullable(),
  seoTitle: z.string().trim().max(160).optional().nullable(),
  seoDescription: z.string().trim().max(320).optional().nullable(),
  canonicalUrl: optionalHttpsUrl,
  tagNames: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  revisionNote: z.string().trim().max(160).optional().default('Pembaruan naskah'),
});

export const pageSaveSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  title: z.string().trim().min(3, 'Judul minimal 3 karakter').max(220),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug minimal 2 karakter')
    .max(120)
    .regex(slugPattern, 'Slug hanya huruf kecil, angka, dan tanda hubung')
    .refine((v) => !isReservedSlug(v), 'Slug ini dicadangkan oleh sistem'),
  bodyHtml: z.string().max(500_000),
  bodyJson: jsonRecordSchema,
  status: z.enum(['draft', 'published', 'archived']),
  template: z.enum(['default', 'landing', 'legal']),
  seoTitle: z.string().trim().max(160).optional().nullable(),
  seoDescription: z.string().trim().max(320).optional().nullable(),
  canonicalUrl: optionalHttpsUrl,
  noIndex: z.boolean().default(false),
});

export const ALLOWED_MEDIA_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export type AllowedMediaMime = (typeof ALLOWED_MEDIA_MIMES)[number];

export const MAX_MEDIA_BYTES_BY_MIME: Readonly<Record<AllowedMediaMime, number>> = {
  'image/jpeg': 8 * 1024 * 1024,
  'image/png': 8 * 1024 * 1024,
  'image/webp': 8 * 1024 * 1024,
  'application/pdf': 35 * 1024 * 1024,
};

export const mediaPresignSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.enum(ALLOWED_MEDIA_MIMES),
  sizeBytes: z.number().int().min(1).max(35 * 1024 * 1024),
  altText: z.string().trim().max(220).optional().default(''),
});

export const mediaConfirmSchema = z.object({
  r2Key: z
    .string()
    .trim()
    .min(10)
    .max(260)
    .regex(/^uploads\/\d{4}\/\d{2}\/[0-9a-f-]+\.(jpg|png|webp|pdf)$/, 'Format r2Key tidak valid'),
  fileName: z.string().trim().min(1).max(180),
  declaredMimeType: z.enum(ALLOWED_MEDIA_MIMES),
  sizeBytes: z.number().int().min(1).max(35 * 1024 * 1024),
  altText: z.string().trim().max(220).optional().default(''),
});
