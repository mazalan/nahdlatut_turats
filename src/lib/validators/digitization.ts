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

export const digitizationPageUpdateSchema = z.object({
  pageId: z.string().trim().min(4).max(120),
  headingAr: z.string().trim().max(300).nullable().optional(),
  matanAr: z.string().max(40_000).nullable().optional(),
  syarahAr: z.string().max(80_000).nullable().optional(),
  footnotesAr: z.string().max(40_000).nullable().optional(),
  uncertainWords: z.array(z.string().trim().min(1).max(120)).max(80).default([]),
  status: z.enum(['ocr_done', 'reviewed']),
});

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
