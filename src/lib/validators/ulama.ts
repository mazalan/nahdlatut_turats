import { z } from 'zod';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const regionQuerySchema = z
  .object({
    level: z.enum(['provinces', 'regencies', 'districts', 'villages']),
    parentId: z.string().trim().max(80).optional(),
  })
  .refine((v) => v.level === 'provinces' || Boolean(v.parentId && v.parentId.length > 0), {
    message: 'parentId wajib diisi untuk level regencies, districts, dan villages.',
  });

export const ulamaSaveSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  fullName: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter').max(180),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(140)
    .regex(slugPattern, 'Slug hanya huruf kecil, angka, dan tanda hubung'),
  arabicName: z.string().trim().max(180).optional().nullable(),
  epithet: z.string().trim().max(180).optional().nullable(),
  birthYear: z.number().int().min(600).max(2100).optional().nullable(),
  deathYear: z.number().int().min(600).max(2100).optional().nullable(),
  hijriSpan: z.string().trim().max(80).optional().nullable(),
  pesantrenName: z.string().trim().max(160).optional().nullable(),
  provinceId: z.string().trim().max(80).optional().nullable(),
  regencyId: z.string().trim().max(80).optional().nullable(),
  districtId: z.string().trim().max(80).optional().nullable(),
  villageId: z.string().trim().max(80).optional().nullable(),
  primaryFields: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
  bioHtml: z.string().max(200_000).default(''),
  portraitKey: z
    .string()
    .trim()
    .max(400)
    .refine(
      (v) => v === '' || v.startsWith('https://') || (v.startsWith('/') && !v.startsWith('//')),
      'URL potret tidak valid',
    )
    .optional()
    .nullable(),
  isFeatured: z.boolean().default(false),
});

export const ulamaWorkSaveSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  ulamaId: z.string().trim().min(1).max(120),
  titleLatin: z.string().trim().min(2, 'Judul karya wajib diisi').max(220),
  titleAr: z.string().trim().max(220).optional().nullable(),
  field: z.string().trim().min(2, 'Bidang ilmu wajib diisi').max(80),
  workType: z.enum(['kitab_cetak', 'manuskrip', 'risalah', 'terjemah']),
  yearWritten: z.string().trim().max(40).optional().nullable(),
  publisherInfo: z.string().trim().max(180).optional().nullable(),
  summary: z.string().trim().max(1000).default(''),
});

export const sanadRelationSchema = z.object({
  teacherUlamaId: z.string().trim().min(1).max(120),
  studentUlamaId: z.string().trim().min(1).max(120),
  sanadField: z.string().trim().min(2).max(120),
  sourceNote: z.string().trim().max(300).optional().nullable(),
}).refine((v) => v.teacherUlamaId !== v.studentUlamaId, {
  message: 'Guru dan murid tidak boleh tokoh yang sama.',
});
