import { z } from 'zod';
import { EDITION_CODES } from '@/lib/maktabah/editions';

export const HIGHLIGHT_COLORS = ['yellow', 'green', 'blue', 'red'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

export const editionCodeSchema = z.enum(EDITION_CODES);

export const toggleLibrarySchema = z.object({
  bookId: z.string().trim().min(1).max(120),
  action: z.enum(['favorite', 'download', 'progress', 'edition']),
  value: z.boolean().optional(),
  editionCode: editionCodeSchema.optional(),
  volumeNumber: z.coerce.number().int().min(1).max(200).optional(),
  pageNumber: z.coerce.number().int().min(1).max(50_000).optional(),
});

export const createBookmarkSchema = z.object({
  bookId: z.string().trim().min(1).max(120),
  editionCode: editionCodeSchema.default('cet2'),
  volumeNumber: z.coerce.number().int().min(1).max(200).default(1),
  pageNumber: z.coerce.number().int().min(1).max(50_000),
  label: z.string().trim().max(120).default(''),
  excerptAr: z.string().trim().max(280).default(''),
});

export const deleteBookmarkSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

export const createAnnotationSchema = z.object({
  bookId: z.string().trim().min(1).max(120),
  editionCode: editionCodeSchema.default('cet2'),
  volumeNumber: z.coerce.number().int().min(1).max(200).default(1),
  pageNumber: z.coerce.number().int().min(1).max(50_000),
  selectedTextAr: z.string().trim().min(2).max(1500),
  highlightColor: z.enum(HIGHLIGHT_COLORS).default('yellow'),
  noteText: z.string().trim().max(1000).default(''),
});

export const updateAnnotationSchema = z.object({
  id: z.string().trim().min(1).max(120),
  highlightColor: z.enum(HIGHLIGHT_COLORS).optional(),
  noteText: z.string().trim().max(1000).optional(),
});

export const federatedSearchSchema = z.object({
  q: z.string().trim().min(2).max(200),
  scope: z.enum(['all', 'hadis', 'tafsir', 'fikih', 'tarajim', 'lughah']).default('all'),
  limit: z.coerce.number().int().min(1).max(20).default(12),
});
