import { z } from 'zod';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isSafeOptionalUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const optionalSafeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(isSafeOptionalUrl, 'URL hanya boleh memakai http://, https://, atau path relatif /')
  .transform((v) => (v.length > 0 ? v : null))
  .nullable()
  .optional();

// 1. Inventarisasi Manuskrip Kuno
export const manuscriptScriptTypeSchema = z.enum(['pegon', 'arab', 'jawi', 'carakan']);
export const manuscriptStatusSchema = z.enum(['pending', 'verified', 'restoration', 'digital']);
export const manuscriptAccessLevelSchema = z.enum(['public', 'researcher']);

export const manuscriptUpsertSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  inventoryCode: z.string().trim().min(2, 'Kode inventaris wajib diisi').max(64),
  slug: z.string().trim().min(2).max(160).regex(slugRegex, 'Slug wajib format kebab-case'),
  title: z.string().trim().min(2, 'Judul naskah wajib diisi').max(220),
  arabicTitle: z.string().trim().max(220).nullable().optional(),
  authorUlamaId: z.string().trim().max(120).nullable().optional(),
  collectionOwner: z.string().trim().min(2, 'Pemilik koleksi wajib diisi').max(200),
  scriptType: manuscriptScriptTypeSchema,
  material: z.string().trim().min(2, 'Bahan naskah wajib diisi').max(120),
  dimensions: z.string().trim().max(100).nullable().optional(),
  inkNotes: z.string().trim().max(400).nullable().optional(),
  colophon: z.string().trim().max(2000).nullable().optional(),
  physicalCondition: z.string().trim().min(2, 'Kondisi fisik wajib diisi').max(200),
  status: manuscriptStatusSchema.default('pending'),
  accessLevel: manuscriptAccessLevelSchema.default('public'),
  totalPages: z.number().int().min(0).max(50000).default(0),
  coverKey: z.string().trim().max(500).nullable().optional(),
});
export type ManuscriptUpsertInput = z.infer<typeof manuscriptUpsertSchema>;

// 2. Produk Store + Varian Dinamis
export const productVariantSchema = z.object({
  label: z.string().trim().min(1, 'Label varian wajib diisi').max(80),
  price: z.number().int().min(0).max(500_000_000),
  stock: z.number().int().min(0).max(1_000_000),
});

export const productUpsertSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  slug: z.string().trim().min(2).max(160).regex(slugRegex, 'Slug wajib format kebab-case'),
  title: z.string().trim().min(2, 'Judul produk wajib diisi').max(220),
  category: z.string().trim().min(2, 'Kategori produk wajib diisi').max(80),
  description: z.string().trim().max(5000).nullable().optional(),
  isbn: z.string().trim().max(40).nullable().optional(),
  price: z.number().int().min(0, 'Harga tidak boleh negatif').max(500_000_000),
  stock: z.number().int().min(0, 'Stok tidak boleh negatif').max(1_000_000),
  weightGrams: z.number().int().min(0).max(100_000).default(0),
  isPublished: z.boolean().default(true),
  coverKey: z.string().trim().max(500).nullable().optional(),
  variants: z.array(productVariantSchema).max(20).default([]),
});
export type ProductUpsertInput = z.infer<typeof productUpsertSchema>;

// 3. Pesanan Store
export const paymentStatusSchema = z.enum(['unpaid', 'paid', 'refunded']);
export const shippingStatusSchema = z.enum(['pending', 'packed', 'shipped', 'delivered']);

export const orderUpdateSchema = z.object({
  orderId: z.string().trim().min(1).max(120),
  paymentStatus: paymentStatusSchema,
  shippingStatus: shippingStatusSchema,
  courierName: z.string().trim().max(80).nullable().optional(),
  trackingNumber: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});
export type OrderUpdateInput = z.infer<typeof orderUpdateSchema>;

export const ALLOWED_PAYMENT_TRANSITIONS: Readonly<
  Record<z.infer<typeof paymentStatusSchema>, readonly z.infer<typeof paymentStatusSchema>[]>
> = {
  unpaid: ['unpaid', 'paid', 'refunded'],
  paid: ['paid', 'refunded'],
  refunded: ['refunded'],
};

export function isOrderShippingValid(
  paymentStatus: z.infer<typeof paymentStatusSchema>,
  shippingStatus: z.infer<typeof shippingStatusSchema>,
): boolean {
  if (paymentStatus !== 'paid' && (shippingStatus === 'shipped' || shippingStatus === 'delivered')) {
    return false;
  }
  return true;
}

// 4. Kurasi Kontributor
export const applicationStatusSchema = z.enum(['pending', 'review', 'approved', 'rejected']);

export const contributorReviewSchema = z.object({
  applicationId: z.string().trim().min(1).max(120),
  status: applicationStatusSchema,
  reviewerNote: z.string().trim().max(1000).nullable().optional(),
});
export type ContributorReviewInput = z.infer<typeof contributorReviewSchema>;

// 5. Agenda & Turats Center
export const eventTypeSchema = z.enum(['webinar', 'workshop', 'festival']);

export const eventUpsertSchema = z
  .object({
    id: z.string().trim().min(1).max(120).optional(),
    slug: z.string().trim().min(2).max(160).regex(slugRegex, 'Slug wajib format kebab-case'),
    title: z.string().trim().min(2, 'Judul agenda wajib diisi').max(220),
    type: eventTypeSchema,
    startAt: z.string().trim().min(10, 'Tanggal mulai wajib diisi'),
    endAt: z.string().trim().nullable().optional(),
    location: z.string().trim().min(2, 'Lokasi / tautan wajib diisi').max(240),
    speakerNames: z.string().trim().max(400).nullable().optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    registrationUrl: optionalSafeUrlSchema,
    coverKey: z.string().trim().max(500).nullable().optional(),
    quota: z.number().int().min(0).max(100_000).default(0),
    registeredCount: z.number().int().min(0).max(100_000).default(0),
    isOpen: z.boolean().default(true),
  })
  .refine(
    (data) => {
      if (!data.endAt) return true;
      const start = Date.parse(data.startAt);
      const end = Date.parse(data.endAt);
      if (Number.isNaN(start) || Number.isNaN(end)) return false;
      return end >= start;
    },
    { message: 'Waktu selesai harus >= waktu mulai', path: ['endAt'] },
  );
export type EventUpsertInput = z.infer<typeof eventUpsertSchema>;

// 6. Kategori & Tag Wacana
export const contentTypeSchema = z.enum(['artikel', 'berita', 'resensi', 'kajian_sanad']);

export const categoryUpsertSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  slug: z.string().trim().min(2).max(120).regex(slugRegex, 'Slug wajib format kebab-case'),
  name: z.string().trim().min(2, 'Nama kategori wajib diisi').max(100),
  type: contentTypeSchema,
  description: z.string().trim().max(400).nullable().optional(),
});
export type CategoryUpsertInput = z.infer<typeof categoryUpsertSchema>;

export const tagCreateSchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(slugRegex, 'Slug wajib format kebab-case'),
  name: z.string().trim().min(2, 'Nama tag wajib diisi').max(60),
});
export type TagCreateInput = z.infer<typeof tagCreateSchema>;

// 7. Profil Tim Nahdlatut Turats
export const teamMemberUpsertSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  name: z.string().trim().min(2, 'Nama anggota tim wajib diisi').max(120),
  roleTitle: z.string().trim().min(2, 'Jabatan wajib diisi').max(120),
  division: z.string().trim().min(2, 'Divisi wajib diisi').max(100),
  bio: z.string().trim().max(1500).nullable().optional(),
  email: z
    .string()
    .trim()
    .max(160)
    .refine((v) => !v || z.email().safeParse(v).success, 'Format email tidak valid')
    .transform((v) => (v.length > 0 ? v : null))
    .nullable()
    .optional(),
  photoKey: z.string().trim().max(500).nullable().optional(),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});
export type TeamMemberUpsertInput = z.infer<typeof teamMemberUpsertSchema>;

export const idOnlySchema = z.object({
  id: z.string().trim().min(1).max(120),
});
