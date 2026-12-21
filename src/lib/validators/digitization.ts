import { z } from 'zod';

export const ALLOWED_SCAN_MIMES = ['image/webp', 'image/jpeg', 'image/png'] as const;
export type AllowedScanMime = (typeof ALLOWED_SCAN_MIMES)[number];

export const digitizationProjectCreateSchema = z.object({
  titleAr: z.string().trim().min(2, 'Judul Arab minimal 2 karakter').max(220),
  titleLatin: z.string().trim().min(2, 'Judul Latin minimal 2 karakter').max(220),
  authorNameAr: z.string().trim().min(2, 'Nama pengarang Arab wajib diisi').max(180),
  authorNameLatin: z.string().trim().min(2, 'Nama pengarang Latin wajib diisi').max(180),
  categoryId: z.string().trim().min(2).max(60),
  scriptType: z.enum(['arab', 'pegon', 'jawi']).default('arab'),
  editionInfo: z.string().trim().max(240).optional().nullable(),
});

export const digitizationScanPresignSchema = z.object({
  projectId: z.string().trim().min(4).max(120),
  pageNumber: z.number().int().min(1).max(2000),
  mimeType: z.enum(ALLOWED_SCAN_MIMES),
  sizeBytes: z.number().int().min(1).max(8 * 1024 * 1024),
});

export const digitizationScanConfirmSchema = z.object({
  projectId: z.string().trim().min(4).max(120),
  pageNumber: z.number().int().min(1).max(2000),
  r2Key: z
    .string()
    .trim()
    .min(10)
    .max(260)
    .regex(/^uploads\/\d{4}\/\d{2}\/[0-9a-f-]+\.(jpg|png|webp)$/, 'Format r2Key tidak valid'),
  declaredMimeType: z.enum(ALLOWED_SCAN_MIMES),
});

export const codicologySchema = z.object({
  siglum: z.string().trim().max(80).optional(),
  repository: z.string().trim().max(180).optional(),
  material: z.string().trim().max(120).optional(),
  watermark: z.string().trim().max(160).optional(),
  dimensionsCm: z.string().trim().max(60).optional(),
  textBlockCm: z.string().trim().max(60).optional(),
  linesPerPage: z.string().trim().max(40).optional(),
  scriptStyle: z.string().trim().max(100).optional(),
  inkColors: z.string().trim().max(120).optional(),
  colophonScribe: z.string().trim().max(160).optional(),
  colophonDate: z.string().trim().max(120).optional(),
  colophonPlace: z.string().trim().max(140).optional(),
  condition: z.string().trim().max(140).optional(),
  bindingNotes: z.string().trim().max(260).optional(),
  illuminationNotes: z.string().trim().max(260).optional(),
});

export const witnessSchema = z.object({
  code: z.string().trim().min(1).max(16),
  label: z.string().trim().min(1).max(140),
  repository: z.string().trim().max(160).optional(),
  yearNote: z.string().trim().max(80).optional(),
});

export const apparatusNoteSchema = z.object({
  id: z.string().trim().min(1).max(80),
  kind: z.enum(['furuq', 'takhrij_hadis', 'takhrij_ayat', 'taliq', 'tarjamah', 'lughah']),
  anchorText: z.string().trim().max(240),
  noteAr: z.string().trim().min(1).max(2000),
  noteId: z.string().trim().max(1000).optional(),
  sourceProvider: z.enum(['shamela', 'turath', 'local', 'manual']).optional(),
  sourceCitation: z.string().trim().max(300).optional(),
  sourceBookId: z.number().int().nullable().optional(),
  sourcePageId: z.number().int().nullable().optional(),
  verified: z.boolean().optional(),
});

export const regionAnnotationSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.enum(['matan', 'syarah', 'hasyiyah', 'kolofon', 'stempel', 'iluminasi', 'lakuna']),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0.01).max(1),
  h: z.number().min(0.01).max(1),
  note: z.string().trim().max(300).optional(),
});

export const digitizationPageUpdateSchema = z.object({
  pageId: z.string().trim().min(4).max(120),
  headingAr: z.string().trim().max(300).nullable().optional(),
  matanAr: z.string().max(40_000).nullable().optional(),
  syarahAr: z.string().max(80_000).nullable().optional(),
  footnotesAr: z.string().max(40_000).nullable().optional(),
  unifiedTextAr: z.string().max(120_000).nullable().optional(),
  catchwordAr: z.string().trim().max(120).nullable().optional(),
  apparatusNotes: z.array(apparatusNoteSchema).max(120).optional(),
  regionAnnotations: z.array(regionAnnotationSchema).max(80).optional(),
  uncertainWords: z.array(z.string().trim().min(1).max(120)).max(80).default([]),
  status: z.enum(['ocr_done', 'reviewed']),
});

export const digitizationCodicologyUpdateSchema = z.object({
  projectId: z.string().trim().min(4).max(120),
  categoryId: z.string().trim().min(2).max(60).optional(),
  editionInfo: z.string().trim().max(240).nullable().optional(),
  codicology: codicologySchema,
  witnesses: z.array(witnessSchema).max(20).optional(),
});

export function composeUnifiedArabicText(parts: {
  headingAr?: string | null;
  matanAr?: string | null;
  syarahAr?: string | null;
  footnotesAr?: string | null;
}): string {
  const chunks: string[] = [];
  if (parts.headingAr?.trim()) chunks.push(parts.headingAr.trim());
  if (parts.matanAr?.trim()) chunks.push(`[متن]\n${parts.matanAr.trim()}\n[/متن]`);
  if (parts.syarahAr?.trim()) chunks.push(parts.syarahAr.trim());
  if (parts.footnotesAr?.trim()) chunks.push(`---\n${parts.footnotesAr.trim()}`);
  return chunks.join('\n\n');
}

export const digitizationOcrRequestSchema = z.object({
  pageId: z.string().trim().min(4).max(120),
});

export const visionOcrResultSchema = z.object({
  headingAr: z.string().nullable().optional().default(null),
  matanAr: z.string().nullable().optional().default(null),
  syarahAr: z.string().nullable().optional().default(null),
  footnotesAr: z.string().nullable().optional().default(null),
  uncertainWords: z.array(z.string()).optional().default([]),
});

export interface ParsedVisionOcrOutput {
  headingAr: string | null;
  matanAr: string | null;
  syarahAr: string | null;
  footnotesAr: string | null;
  uncertainWords: string[];
}

function cleanNullableText(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Parses Vision AI OCR output cleanly, stripping optional Markdown JSON fences
 * and falling back safely to plain `syarahAr` if the provider ignores JSON mode.
 */
export function parseVisionOcrJson(rawText: string): ParsedVisionOcrOutput {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      headingAr: null,
      matanAr: null,
      syarahAr: null,
      footnotesAr: null,
      uncertainWords: [],
    };
  }

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenceMatch?.[1] ?? trimmed).trim();
  const braceStart = candidate.indexOf('{');
  const braceEnd = candidate.lastIndexOf('}');

  if (braceStart !== -1 && braceEnd > braceStart) {
    try {
      const parsedJson: unknown = JSON.parse(candidate.slice(braceStart, braceEnd + 1));
      const validated = visionOcrResultSchema.safeParse(parsedJson);
      if (validated.success) {
        const cleanUncertain = validated.data.uncertainWords
          .map((w) => w.trim())
          .filter(Boolean)
          .slice(0, 80);

        return {
          headingAr: cleanNullableText(validated.data.headingAr),
          matanAr: cleanNullableText(validated.data.matanAr),
          syarahAr: cleanNullableText(validated.data.syarahAr),
          footnotesAr: cleanNullableText(validated.data.footnotesAr),
          uncertainWords: cleanUncertain,
        };
      }
    } catch {
      // Fall through to plain text fallback.
    }
  }

  return {
    headingAr: null,
    matanAr: null,
    syarahAr: trimmed,
    footnotesAr: null,
    uncertainWords: [],
  };
}
