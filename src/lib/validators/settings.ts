import { z } from 'zod';

const safeUrlOrEmpty = z
  .string()
  .trim()
  .max(400)
  .refine(
    (v) => v === '' || v.startsWith('https://') || v.startsWith('http://') || (v.startsWith('/') && !v.startsWith('//')),
    'URL harus diawali https://, http://, atau /',
  );

export const generalSettingsSchema = z.object({
  siteName: z.string().trim().min(2).max(80),
  tagline: z.string().trim().min(2).max(140),
  description: z.string().trim().max(320),
  contactEmail: z.string().trim().max(120),
  contactPhone: z.string().trim().max(40),
  officeAddress: z.string().trim().max(260),
  officeHours: z.string().trim().max(120),
  copyrightText: z.string().trim().max(140),
  socialInstagram: safeUrlOrEmpty,
  socialYoutube: safeUrlOrEmpty,
  socialTwitter: safeUrlOrEmpty,
  socialTelegram: safeUrlOrEmpty,
});

export const homeSettingsSchema = z.object({
  heroBadge: z.string().trim().max(80),
  heroHeadingLine1: z.string().trim().max(80),
  heroHeadingLine2: z.string().trim().max(80),
  heroHeadingLine3: z.string().trim().max(80),
  heroDescription: z.string().trim().max(320),
  heroPrimaryCtaLabel: z.string().trim().max(50),
  heroPrimaryCtaHref: safeUrlOrEmpty,
  heroSecondaryCtaLabel: z.string().trim().max(50),
  heroSecondaryCtaHref: safeUrlOrEmpty,
  bookSliderTitle: z.string().trim().max(120),
  bookSliderSubtitle: z.string().trim().max(280),
  bookSliderAutoplay: z.boolean(),
  bookSliderDelayMs: z.number().int().min(1500).max(15000),
  bookSliderLimit: z.number().int().min(4).max(20),
  showMarquee: z.boolean(),
  showExplorationBento: z.boolean(),
  showBookSlider: z.boolean(),
  showGallery: z.boolean(),
  showTimeline: z.boolean(),
  showWacanaSection: z.boolean(),
  showAgendaSection: z.boolean(),
  showStoreSection: z.boolean(),
  showQuoteCta: z.boolean(),
  quoteArabic: z.string().trim().max(300),
  quoteTranslation: z.string().trim().max(320),
  ctaHeading: z.string().trim().max(140),
  ctaDescription: z.string().trim().max(280),
});

export const wacanaSettingsSchema = z.object({
  heroTitle: z.string().trim().min(3).max(140),
  heroDescription: z.string().trim().max(320),
  perPage: z.number().int().min(2).max(24),
  layout: z.enum(['grid-2', 'grid-3', 'list']),
  showFeaturedHero: z.boolean(),
  showExcerpt: z.boolean(),
  showAuthor: z.boolean(),
  showReadTime: z.boolean(),
  showCategoryFilter: z.boolean(),
  defaultSort: z.enum(['newest', 'oldest', 'title']),
});

export const appearanceSettingsSchema = z.object({
  defaultTheme: z.enum(['light', 'white', 'dark', 'system']),
  defaultFontPreset: z.enum(['classic', 'modern']),
  defaultFontSize: z.enum(['normal', 'comfortable', 'large']),
});

export const seoSystemSettingsSchema = z.object({
  canonicalBaseUrl: z.string().trim().max(200),
  defaultOgImage: safeUrlOrEmpty,
  googleSiteVerification: z.string().trim().max(160),
  analyticsScriptUrl: safeUrlOrEmpty,
  analyticsWebsiteId: z.string().trim().max(120),
  maintenanceMode: z.boolean(),
  maintenanceMessage: z.string().trim().max(260),
});

export const siteSettingsBundleSchema = z.object({
  general: generalSettingsSchema,
  home: homeSettingsSchema,
  wacana: wacanaSettingsSchema,
  appearance: appearanceSettingsSchema,
  seo: seoSystemSettingsSchema,
});

export type GeneralSettings = z.infer<typeof generalSettingsSchema>;
export type HomeSettings = z.infer<typeof homeSettingsSchema>;
export type WacanaSettings = z.infer<typeof wacanaSettingsSchema>;
export type AppearanceSettings = z.infer<typeof appearanceSettingsSchema>;
export type SeoSystemSettings = z.infer<typeof seoSystemSettingsSchema>;
export type SiteSettingsBundle = z.infer<typeof siteSettingsBundleSchema>;

export const storageConfigUpdateSchema = z.object({
  activeDriver: z.enum(['local', 'r2']),
  r2AccountId: z.string().trim().max(120).optional().default(''),
  r2BucketName: z.string().trim().max(120).optional().default(''),
  r2PublicBaseUrl: safeUrlOrEmpty.optional().default(''),
  r2AccessKeyId: z.string().trim().max(160).optional().default(''),
  r2SecretAccessKey: z.string().trim().max(240).optional().default(''),
  webpQuality: z.number().int().min(60).max(95),
  maxUploadMb: z.number().int().min(1).max(35),
  autoFallbackLocal: z.boolean(),
});

export type StorageConfigUpdateInput = z.infer<typeof storageConfigUpdateSchema>;

export const DEFAULT_SITE_SETTINGS: SiteSettingsBundle = {
  general: {
    siteName: 'NAHDLATUT TURATS',
    tagline: 'Pusat Khazanah & Manuskrip Ulama Nusantara',
    description:
      'Portal digitalisasi, inventarisasi kodikologis, Maktabah ribuan kitab klasik, direktori ulama Nusantara, dan kajian turats.',
    contactEmail: 'redaksi@nahdlatutturats.id',
    contactPhone: '+62 812-0000-0000',
    officeAddress: 'Turats Center · Jombang & Jakarta, Indonesia',
    officeHours: 'Senin – Sabtu · 08.30 – 16.30 WIB',
    copyrightText: 'Nahdlatut Turats Nusantara',
    socialInstagram: '',
    socialYoutube: '',
    socialTwitter: '',
    socialTelegram: '',
  },
  home: {
    heroBadge: 'Khazanah & Digitalisasi Turats Nusantara',
    heroHeadingLine1: 'Menghubungkan Sanad,',
    heroHeadingLine2: 'Merawat Khazanah',
    heroHeadingLine3: 'Keilmuan Nusantara',
    heroDescription:
      'Portal digitalisasi, inventarisasi kodikologis, Maktabah ribuan kitab klasik, dan kajian turats karya para ulama Nusantara dari abad ke-16 hingga kontemporer.',
    heroPrimaryCtaLabel: 'Jelajahi Maktabah Kitab →',
    heroPrimaryCtaHref: '/kitab',
    heroSecondaryCtaLabel: 'Daftar Ulama Nusantara',
    heroSecondaryCtaHref: '/ulama',
    bookSliderTitle: 'Rak Kitab Pilihan dari Korpus Digital',
    bookSliderSubtitle:
      'Nikmati nuansa membaca kertas putih modern dengan pemisahan Matan, Syarah, dan Hasyiyah, mode harakat/gundul, serta Fihris hierarkis RTL.',
    bookSliderAutoplay: true,
    bookSliderDelayMs: 3800,
    bookSliderLimit: 10,
    showMarquee: true,
    showExplorationBento: true,
    showBookSlider: true,
    showGallery: true,
    showTimeline: true,
    showWacanaSection: true,
    showAgendaSection: true,
    showStoreSection: true,
    showQuoteCta: true,
    quoteArabic: 'مَنْ كَتَبَ عِلْمًا فَقَدْ أَحْيَا التُّرَاثَ، وَمَنْ حَفِظَ نُسْخَةً فَقَدْ صَانَ تَارِيْخَ أُمَّةٍ',
    quoteTranslation:
      'Barang siapa menuliskan ilmu, ia menghidupkan peradaban; dan barang siapa merawat satu naskah, ia menjaga ingatan sebuah umat.',
    ctaHeading: 'Memiliki Koleksi Naskah atau Tertarik Meneliti?',
    ctaDescription:
      'Bergabunglah bersama jaringan filolog, pustakawan pesantren, dan kontributor Nahdlatut Turats untuk mendigitalisasi dan mengkaji khazanah Nusantara.',
  },
  wacana: {
    heroTitle: 'Wacana, Berita & Resensi Kitab Nusantara',
    heroDescription:
      'Kajian filologi, laporan konservasi manuskrip, ulasan kitab klasik, dan catatan sanad dari para peneliti Nahdlatut Turats.',
    perPage: 6,
    layout: 'grid-2',
    showFeaturedHero: true,
    showExcerpt: true,
    showAuthor: true,
    showReadTime: true,
    showCategoryFilter: true,
    defaultSort: 'newest',
  },
  appearance: {
    defaultTheme: 'light',
    defaultFontPreset: 'classic',
    defaultFontSize: 'comfortable',
  },
  seo: {
    canonicalBaseUrl: 'https://nahdlatutturats.id',
    defaultOgImage: '/images/hero-manuscript.jpg',
    googleSiteVerification: '',
    analyticsScriptUrl: '',
    analyticsWebsiteId: '',
    maintenanceMode: false,
    maintenanceMessage:
      'Situs sedang dalam pemeliharaan terjadwal untuk peningkatan layanan khazanah. Silakan kembali beberapa saat lagi.',
  },
};
