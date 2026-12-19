import { z } from 'zod';

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type PaginationInput = z.infer<typeof paginationSchema>;

export const ulamaFilterSchema = z.object({
  provinceId: z.string().trim().min(1).max(64).optional(),
  regencyId: z.string().trim().min(1).max(64).optional(),
  districtId: z.string().trim().min(1).max(64).optional(),
  villageId: z.string().trim().min(1).max(64).optional(),
  field: z.string().trim().min(1).max(64).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export type UlamaFilterInput = z.infer<typeof ulamaFilterSchema>;

export const postDraftSchema = z.object({
  title: z.string().trim().min(5).max(180),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(180)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case'),
  categoryId: z.string().trim().min(1).max(64),
  excerpt: z.string().trim().min(10).max(400),
  bodyHtml: z.string().trim().min(20).max(200_000),
  meta: z
    .object({
      rating: z.number().min(1).max(5).optional(),
      publisher: z.string().trim().max(120).optional(),
      isbn: z.string().trim().max(32).optional(),
      pageCount: z.number().int().positive().max(20_000).optional(),
    })
    .optional(),
});

export type PostDraftInput = z.infer<typeof postDraftSchema>;

export const contributorApplicationSchema = z.object({
  fullName: z.string().trim().min(3).max(120),
  email: z.string().trim().email().max(160),
  affiliation: z.string().trim().min(2).max(160),
  focusRegion: z.string().trim().max(160).optional(),
  expertise: z.array(z.string().trim().min(1).max(64)).min(1).max(6),
  scriptsReadable: z.array(z.string().trim().min(1).max(64)).min(1).max(6),
  motivation: z.string().trim().min(20).max(2_000),
});

export type ContributorApplicationInput = z.infer<typeof contributorApplicationSchema>;

const ALLOWED_UPLOAD_MIMES = new Set<string>([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const uploadMetadataSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.string().refine((v) => ALLOWED_UPLOAD_MIMES.has(v), {
    message: 'Tipe file tidak diizinkan (hanya PDF, JPG, PNG, WebP)',
  }),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024, 'Ukuran file maksimal 10MB'),
});

export type UploadMetadataInput = z.infer<typeof uploadMetadataSchema>;
