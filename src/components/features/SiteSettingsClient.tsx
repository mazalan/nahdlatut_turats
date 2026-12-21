'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useForm, useWatch } from 'react-hook-form';
import { useTheme } from 'next-themes';
import {
  ArrowRight,
  Check,
  CloudUpload,
  Globe,
  HardDrive,
  Home,
  LayoutTemplate,
  Newspaper,
  Palette,
  Save,
  ShieldCheck,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  migrateLocalToR2Action,
  saveSiteSettingsSectionAction,
  saveStorageConfigAction,
  testR2ConnectionAction,
} from '@/app/admin/settings/actions';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ImageUploadField } from '@/components/features/media/ImageUploadField';
import { useTypography } from '@/components/providers/TypographyProvider';
import type { PublicStorageConfigSummary } from '@/lib/storage/config';
import type {
  AppearanceSettings,
  GeneralSettings,
  HomeSettings,
  SeoSystemSettings,
  SiteSettingsBundle,
  StorageConfigUpdateInput,
  WacanaSettings,
} from '@/lib/validators/settings';

type TabId = 'general' | 'home' | 'wacana' | 'appearance' | 'storage' | 'seo';

const TABS: readonly { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'general', label: 'Umum & Identitas', icon: Globe },
  { id: 'home', label: 'Beranda (/)', icon: Home },
  { id: 'wacana', label: 'Wacana (/wacana)', icon: Newspaper },
  { id: 'appearance', label: 'Tampilan Default', icon: Palette },
  { id: 'storage', label: 'Storage (Lokal ↔ R2)', icon: HardDrive },
  { id: 'seo', label: 'SEO, Analitik & Sistem', icon: ShieldCheck },
];

const inputClass =
  'h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';
const textareaClass =
  'w-full rounded-xl border border-line bg-surface-soft p-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';
const labelClass = 'mb-1 block text-xs font-semibold text-fg-secondary';

interface SiteSettingsClientProps {
  initialSettings: SiteSettingsBundle;
  initialStorage: PublicStorageConfigSummary;
}

export function SiteSettingsClient({ initialSettings, initialStorage }: SiteSettingsClientProps) {
  const { setTheme } = useTheme();
  const { setFontPreset, setFontSize } = useTypography();
  const [tab, setTab] = useState<TabId>('general');
  const [isPending, startTransition] = useTransition();
  const [migrateConfirmOpen, setMigrateConfirmOpen] = useState(false);
  const [testingR2, setTestingR2] = useState(false);
  const [migrating, setMigrating] = useState(false);

  const generalForm = useForm<GeneralSettings>({ defaultValues: initialSettings.general });
  const homeForm = useForm<HomeSettings>({ defaultValues: initialSettings.home });
  const wacanaForm = useForm<WacanaSettings>({ defaultValues: initialSettings.wacana });
  const appearanceForm = useForm<AppearanceSettings>({ defaultValues: initialSettings.appearance });
  const selectedTheme = useWatch({ control: appearanceForm.control, name: 'defaultTheme' });
  const seoForm = useForm<SeoSystemSettings>({ defaultValues: initialSettings.seo });
  const defaultOgImageVal = useWatch({ control: seoForm.control, name: 'defaultOgImage' });
  const storageForm = useForm<StorageConfigUpdateInput>({
    defaultValues: {
      activeDriver: initialStorage.activeDriver,
      r2AccountId: initialStorage.r2AccountId,
      r2BucketName: initialStorage.r2BucketName,
      r2PublicBaseUrl: initialStorage.r2PublicBaseUrl,
      r2AccessKeyId: initialStorage.r2AccessKeyId,
      r2SecretAccessKey: '',
      webpQuality: initialStorage.webpQuality,
      maxUploadMb: initialStorage.maxUploadMb,
      autoFallbackLocal: initialStorage.autoFallbackLocal,
    },
  });

  function submitSection(
    section: 'general' | 'home' | 'wacana' | 'appearance' | 'seo',
    values: unknown,
  ): void {
    startTransition(async () => {
      const res = await saveSiteSettingsSectionAction(section, values);
      if (res.ok) {
        if (section === 'appearance') {
          const ap = values as AppearanceSettings;
          setTheme(ap.defaultTheme);
          setFontPreset(ap.defaultFontPreset);
          setFontSize(ap.defaultFontSize);
          toast.success('Default tampilan disimpan & langsung diterapkan ke browser ini.');
        } else {
          toast.success(res.message);
        }
      } else {
        toast.error(res.message);
      }
    });
  }

  function submitStorage(values: StorageConfigUpdateInput): void {
    startTransition(async () => {
      const res = await saveStorageConfigAction(values);
      if (res.ok) {
        toast.success(res.message);
        storageForm.setValue('r2SecretAccessKey', '');
      } else {
        toast.error(res.message);
      }
    });
  }

  async function handleTestR2(): Promise<void> {
    setTestingR2(true);
    try {
      const res = await testR2ConnectionAction();
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    } finally {
      setTestingR2(false);
    }
  }

  async function handleMigrateToR2(): Promise<void> {
    setMigrating(true);
    try {
      const res = await migrateLocalToR2Action();
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    } finally {
      setMigrating(false);
      setMigrateConfirmOpen(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Tabs + Quick Link to AI Settings */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5 shadow-xs">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-brand text-brand-fg shadow-xs'
                    : 'text-fg-secondary hover:bg-surface-soft hover:text-fg'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <Link
          href="/admin/settings/ai"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-gold-400/60 bg-gold-soft px-4 text-xs font-semibold text-[#8a5a10] hover:brightness-95"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Pengaturan AI &amp; OCR
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* TAB 1: GENERAL */}
      {tab === 'general' ? (
        <form
          onSubmit={generalForm.handleSubmit((v) => submitSection('general', v))}
          className="rounded-2xl border border-line bg-surface p-6 shadow-xs"
        >
          <h2 className="font-serif text-xl font-semibold text-fg">
            Identitas Situs, Kontak &amp; Footer
          </h2>
          <p className="mt-1 mb-5 text-xs text-fg-muted">
            Perubahan langsung memperbarui identitas di Footer, metadata publik, dan info kontak.
          </p>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Nama Situs</label>
              <input {...generalForm.register('siteName')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Tagline Singkat</label>
              <input {...generalForm.register('tagline')} className={inputClass} />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Deskripsi Lembaga (Footer &amp; Meta)</label>
              <textarea rows={2} {...generalForm.register('description')} className={textareaClass} />
            </div>
            <div>
              <label className={labelClass}>Email Resmi</label>
              <input {...generalForm.register('contactEmail')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>No. Telepon / WhatsApp</label>
              <input {...generalForm.register('contactPhone')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Alamat Sekretariat</label>
              <input {...generalForm.register('officeAddress')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Jam Layanan</label>
              <input {...generalForm.register('officeHours')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Instagram URL</label>
              <input {...generalForm.register('socialInstagram')} placeholder="https://instagram.com/..." className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>YouTube URL</label>
              <input {...generalForm.register('socialYoutube')} placeholder="https://youtube.com/..." className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>X / Twitter URL</label>
              <input {...generalForm.register('socialTwitter')} placeholder="https://x.com/..." className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Telegram URL</label>
              <input {...generalForm.register('socialTelegram')} placeholder="https://t.me/..." className={inputClass} />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Teks Hak Cipta (Copyright Footer)</label>
              <input {...generalForm.register('copyrightText')} className={inputClass} />
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={isPending}>
              <Save className="h-3.5 w-3.5" />
              Simpan Umum &amp; Identitas
            </Button>
          </div>
        </form>
      ) : null}

      {/* TAB 2: HOME */}
      {tab === 'home' ? (
        <form
          onSubmit={homeForm.handleSubmit((v) =>
            submitSection('home', {
              ...v,
              bookSliderDelayMs: Number(v.bookSliderDelayMs),
              bookSliderLimit: Number(v.bookSliderLimit),
            }),
          )}
          className="space-y-5 rounded-2xl border border-line bg-surface p-6 shadow-xs"
        >
          <div>
            <h2 className="font-serif text-xl font-semibold text-fg">
              Pengaturan Beranda Utama (/)
            </h2>
            <p className="mt-1 text-xs text-fg-muted">
              Atur headline hero, kecepatan jeda slider Maktabah kitab, serta nyala/matikan setiap seksi.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Badge Atas Hero</label>
              <input {...homeForm.register('heroBadge')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Judul Hero — Baris 1</label>
              <input {...homeForm.register('heroHeadingLine1')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Judul Hero — Baris 2</label>
              <input {...homeForm.register('heroHeadingLine2')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Judul Hero — Baris 3</label>
              <input {...homeForm.register('heroHeadingLine3')} className={inputClass} />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Deskripsi Hero</label>
              <textarea rows={2} {...homeForm.register('heroDescription')} className={textareaClass} />
            </div>
            <div>
              <label className={labelClass}>Label Tombol Utama</label>
              <input {...homeForm.register('heroPrimaryCtaLabel')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>URL Tombol Utama</label>
              <input {...homeForm.register('heroPrimaryCtaHref')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Label Tombol Sekunder</label>
              <input {...homeForm.register('heroSecondaryCtaLabel')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>URL Tombol Sekunder</label>
              <input {...homeForm.register('heroSecondaryCtaHref')} className={inputClass} />
            </div>
          </div>

          <div className="rounded-xl border border-gold-400/45 bg-surface-soft p-4">
            <h3 className="mb-3 font-serif text-base font-semibold text-fg">
              Pengaturan Slider Maktabah Kitab
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className={labelClass}>Judul Seksi Slider Kitab</label>
                <input {...homeForm.register('bookSliderTitle')} className={inputClass} />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Subjudul Slider</label>
                <input {...homeForm.register('bookSliderSubtitle')} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Jeda Slider Otomatis (ms — mis. 3800 = 3,8 dtk)</label>
                <input
                  type="number"
                  min={1500}
                  max={15000}
                  step={100}
                  {...homeForm.register('bookSliderDelayMs', { valueAsNumber: true })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Jumlah Kitab di Slider (4–20)</label>
                <input
                  type="number"
                  min={4}
                  max={20}
                  {...homeForm.register('bookSliderLimit', { valueAsNumber: true })}
                  className={inputClass}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-fg">
                <input
                  type="checkbox"
                  {...homeForm.register('bookSliderAutoplay')}
                  className="h-4 w-4 accent-brand"
                />
                Aktifkan autoplay slider kitab (otomatis jeda saat di-hover)
              </label>
            </div>
          </div>

          <div>
            <h3 className="mb-3 font-serif text-base font-semibold text-fg">
              Tampil / Sembunyikan Seksi Beranda
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ['showMarquee', 'Pita Marquee Disiplin Ilmu'],
                  ['showExplorationBento', 'Bento Eksplorasi Interaktif'],
                  ['showBookSlider', 'Slider Maktabah Kitab'],
                  ['showGallery', 'Galeri Visual & Lightbox'],
                  ['showTimeline', 'Linimasa Ulama Abad 16–20'],
                  ['showWacanaSection', 'Seksi Wacana & Resensi'],
                  ['showAgendaSection', 'Seksi Agenda & Workshop'],
                  ['showStoreSection', 'Etalase Turats Store'],
                  ['showQuoteCta', 'Maqolah Arab & CTA Kontributor'],
                ] as const
              ).map(([field, lbl]) => (
                <label
                  key={field}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 py-2.5 text-xs font-medium text-fg"
                >
                  <input type="checkbox" {...homeForm.register(field)} className="h-4 w-4 accent-brand" />
                  {lbl}
                </label>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className={labelClass}>Maqolah Arab Monumental</label>
              <textarea
                rows={2}
                dir="rtl"
                lang="ar"
                {...homeForm.register('quoteArabic')}
                className={`${textareaClass} font-arab text-right text-lg`}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Terjemahan Maqolah</label>
              <input {...homeForm.register('quoteTranslation')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Judul CTA Bawah</label>
              <input {...homeForm.register('ctaHeading')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Deskripsi CTA Bawah</label>
              <input {...homeForm.register('ctaDescription')} className={inputClass} />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={isPending}>
              <Save className="h-3.5 w-3.5" />
              Simpan Pengaturan Beranda
            </Button>
          </div>
        </form>
      ) : null}

      {/* TAB 3: WACANA */}
      {tab === 'wacana' ? (
        <form
          onSubmit={wacanaForm.handleSubmit((v) =>
            submitSection('wacana', { ...v, perPage: Number(v.perPage) }),
          )}
          className="space-y-5 rounded-2xl border border-line bg-surface p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-fg">
                Pengaturan Tampilan Wacana (/wacana)
              </h2>
              <p className="mt-1 text-xs text-fg-muted">
                Kendalikan jumlah artikel per halaman (pagination), tata letak grid/list, dan elemen kartu.
              </p>
            </div>
            <Link
              href="/wacana"
              target="_blank"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface-soft px-3 text-xs font-semibold text-brand hover:border-gold-400"
            >
              <LayoutTemplate className="h-3.5 w-3.5" />
              Lihat /wacana
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className={labelClass}>Judul Header Wacana</label>
              <input {...wacanaForm.register('heroTitle')} className={inputClass} />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Deskripsi Header Wacana</label>
              <textarea rows={2} {...wacanaForm.register('heroDescription')} className={textareaClass} />
            </div>
            <div>
              <label className={labelClass}>Jumlah Artikel per Halaman (Pagination)</label>
              <select
                {...wacanaForm.register('perPage', { valueAsNumber: true })}
                className={inputClass}
              >
                {[4, 6, 8, 9, 12, 16, 20, 24].map((n) => (
                  <option key={n} value={n}>
                    {n} artikel / halaman
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Mode Tata Letak Daftar</label>
              <select {...wacanaForm.register('layout')} className={inputClass}>
                <option value="grid-2">Grid 2 Kolom (Editorial Lega)</option>
                <option value="grid-3">Grid 3 Kolom (Kompak Majalah)</option>
                <option value="list">List Horizontal (Klasik Jurnal)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Urutan Bawaan</label>
              <select {...wacanaForm.register('defaultSort')} className={inputClass}>
                <option value="newest">Terbaru terlebih dahulu</option>
                <option value="oldest">Terlama terlebih dahulu</option>
                <option value="title">Abjad Judul (A–Z)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ['showFeaturedHero', 'Tampilkan Banner Sorotan Utama'],
                ['showCategoryFilter', 'Tampilkan Tab Filter Kategori'],
                ['showExcerpt', 'Tampilkan Ringkasan Artikel'],
                ['showAuthor', 'Tampilkan Nama Penulis'],
                ['showReadTime', 'Tampilkan Estimasi Menit Baca'],
              ] as const
            ).map(([field, lbl]) => (
              <label
                key={field}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 py-2.5 text-xs font-medium text-fg"
              >
                <input type="checkbox" {...wacanaForm.register(field)} className="h-4 w-4 accent-brand" />
                {lbl}
              </label>
            ))}
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={isPending}>
              <Save className="h-3.5 w-3.5" />
              Simpan Pengaturan Wacana
            </Button>
          </div>
        </form>
      ) : null}

      {/* TAB 4: APPEARANCE */}
      {tab === 'appearance' ? (
        <form
          onSubmit={appearanceForm.handleSubmit((v) => submitSection('appearance', v))}
          className="space-y-5 rounded-2xl border border-line bg-surface p-6 shadow-xs"
        >
          <div>
            <h2 className="font-serif text-xl font-semibold text-fg">
              Default Tampilan &amp; Tipografi Global
            </h2>
            <p className="mt-1 text-xs text-fg-muted">
              Klik kartu tema untuk langsung mencoba di browser Anda, lalu tekan <strong>Simpan</strong> agar menjadi default pengunjung baru.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                {
                  id: 'light',
                  label: 'Krem Parchment',
                  desc: 'Hangat klasik (#f8f3e6)',
                  swatch: 'bg-[#f8f3e6] border-[#e2d5b8]',
                  dot: 'bg-[#0c3b2e]',
                },
                {
                  id: 'white',
                  label: 'Putih Bersih',
                  desc: 'Studio modern (#ffffff)',
                  swatch: 'bg-white border-slate-300',
                  dot: 'bg-[#0c3b2e]',
                },
                {
                  id: 'dark',
                  label: 'Emerald Obsidian',
                  desc: 'Gelap elegan (#0a1210)',
                  swatch: 'bg-[#0a1210] border-[#243931]',
                  dot: 'bg-[#2ea07d]',
                },
                {
                  id: 'system',
                  label: 'Ikuti Sistem',
                  desc: 'Otomatis sesuai perangkat',
                  swatch: 'bg-gradient-to-r from-[#ffffff] to-[#0a1210] border-line',
                  dot: 'bg-gold-500',
                },
              ] as const
            ).map((opt) => {
              const active = selectedTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    appearanceForm.setValue('defaultTheme', opt.id, { shouldDirty: true });
                    setTheme(opt.id);
                  }}
                  className={`flex cursor-pointer flex-col items-start rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-brand bg-brand-soft ring-2 ring-brand/25'
                      : 'border-line bg-surface-soft hover:border-line-strong'
                  }`}
                >
                  <div className="mb-2.5 flex w-full items-center justify-between">
                    <span className={`inline-flex h-8 w-14 items-center justify-end rounded-lg border px-1.5 shadow-inner ${opt.swatch}`}>
                      <span className={`h-3 w-3 rounded-full ${opt.dot}`} />
                    </span>
                    {active ? <Check className="h-4 w-4 text-brand" /> : null}
                  </div>
                  <p className="text-xs font-semibold text-fg">{opt.label}</p>
                  <p className="mt-0.5 text-[11px] text-fg-muted">{opt.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className={labelClass}>Tema Warna Default</label>
              <select
                {...appearanceForm.register('defaultTheme')}
                onChange={(e) => {
                  const val = e.target.value as AppearanceSettings['defaultTheme'];
                  appearanceForm.setValue('defaultTheme', val, { shouldDirty: true });
                  setTheme(val);
                }}
                className={inputClass}
              >
                <option value="light">Krem Parchment (Hangat Klasik)</option>
                <option value="white">Putih Bersih (Studio White)</option>
                <option value="dark">Emerald Obsidian (Gelap)</option>
                <option value="system">Ikuti Sistem Perangkat</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Preset Font Default</label>
              <select {...appearanceForm.register('defaultFontPreset')} className={inputClass}>
                <option value="classic">Klasik Turats (Newsreader + Jakarta)</option>
                <option value="modern">Modern Clean (Inter gaya shadcn)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Skala Ukuran Font Default</label>
              <select {...appearanceForm.register('defaultFontSize')} className={inputClass}>
                <option value="normal">Standar (16px)</option>
                <option value="comfortable">Nyaman (17.25px)</option>
                <option value="large">Besar (18.5px)</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={isPending}>
              <Save className="h-3.5 w-3.5" />
              Simpan Default Tampilan
            </Button>
          </div>
        </form>
      ) : null}

      {/* TAB 5: STORAGE LOCAL <-> R2 */}
      {tab === 'storage' ? (
        <div className="space-y-5">
          {/* Status Strip */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-surface p-4 shadow-xs">
              <p className="text-[11px] font-bold text-fg-muted uppercase">Driver Aktif</p>
              <p className="mt-1 font-serif text-xl font-semibold text-brand uppercase">
                {initialStorage.activeDriver === 'r2' ? 'Cloudflare R2' : 'Lokal (VPS / Dev)'}
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4 shadow-xs">
              <p className="text-[11px] font-bold text-fg-muted uppercase">Berkas di Lokal</p>
              <p className="mt-1 font-serif text-xl font-semibold text-fg tabular-nums">
                {initialStorage.localAssetsCount} berkas
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4 shadow-xs">
              <p className="text-[11px] font-bold text-fg-muted uppercase">Berkas di Cloudflare R2</p>
              <p className="mt-1 font-serif text-xl font-semibold text-fg tabular-nums">
                {initialStorage.r2AssetsCount} berkas
              </p>
            </div>
          </div>

          <form
            onSubmit={storageForm.handleSubmit((v) =>
              submitStorage({
                ...v,
                webpQuality: Number(v.webpQuality),
                maxUploadMb: Number(v.maxUploadMb),
              }),
            )}
            className="space-y-5 rounded-2xl border border-line bg-surface p-6 shadow-xs"
          >
            <div>
              <h2 className="font-serif text-xl font-semibold text-fg">
                Penyimpanan Media: Lokal dulu → Migrasi 1-Klik ke Cloudflare R2
              </h2>
              <p className="mt-1 text-xs text-fg-muted">
                Selama belum punya R2, semua upload WebP tersimpan aman di disk lokal. Secret Key R2
                dienkripsi AES-256-GCM di PostgreSQL dan tidak pernah dikirim balik ke browser.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className={labelClass}>Driver Penyimpanan Utama</label>
                <select {...storageForm.register('activeDriver')} className={inputClass}>
                  <option value="local">Lokal (storage/uploads/)</option>
                  <option value="r2">Cloudflare R2 (S3 Compatible)</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Kualitas Kompresi WebP (60–95)</label>
                <input
                  type="number"
                  min={60}
                  max={95}
                  {...storageForm.register('webpQuality', { valueAsNumber: true })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Batas Ukuran Upload (MB)</label>
                <input
                  type="number"
                  min={1}
                  max={35}
                  {...storageForm.register('maxUploadMb', { valueAsNumber: true })}
                  className={inputClass}
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-soft px-3.5 py-2.5 text-xs font-medium text-fg">
              <input
                type="checkbox"
                {...storageForm.register('autoFallbackLocal')}
                className="h-4 w-4 accent-brand"
              />
              Fallback otomatis ke penyimpanan lokal jika koneksi R2 gagal sementara
            </label>

            <div className="grid gap-4 border-t border-line pt-5 md:grid-cols-2">
              <div>
                <label className={labelClass}>R2 Account ID</label>
                <input
                  {...storageForm.register('r2AccountId')}
                  placeholder="cth: 4a8f12c9..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>R2 Bucket Name</label>
                <input
                  {...storageForm.register('r2BucketName')}
                  placeholder="cth: nahdlatut-turats-media"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>R2 Public Base URL</label>
                <input
                  {...storageForm.register('r2PublicBaseUrl')}
                  placeholder="https://cdn.nahdlatutturats.id"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>R2 Access Key ID</label>
                <input
                  {...storageForm.register('r2AccessKeyId')}
                  placeholder="Access Key S3 R2"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>
                  R2 Secret Access Key{' '}
                  {initialStorage.r2SecretMasked ? (
                    <span className="font-normal text-emerald-700 dark:text-emerald-300">
                      (Tersimpan: {initialStorage.r2SecretMasked} — kosongkan jika tidak diubah)
                    </span>
                  ) : null}
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  {...storageForm.register('r2SecretAccessKey')}
                  placeholder="Kosongkan untuk mempertahankan secret yang sudah tersimpan"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={testingR2}
                  onClick={() => void handleTestR2()}
                >
                  <Wifi className="h-3.5 w-3.5" />
                  Test Koneksi R2
                </Button>
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  disabled={initialStorage.localAssetsCount === 0}
                  onClick={() => setMigrateConfirmOpen(true)}
                >
                  <CloudUpload className="h-3.5 w-3.5" />
                  Migrasi {initialStorage.localAssetsCount} Berkas Lokal → R2
                </Button>
              </div>
              <Button type="submit" variant="primary" size="sm" loading={isPending}>
                <Save className="h-3.5 w-3.5" />
                Simpan Pengaturan Storage
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* TAB 6: SEO, ANALYTICS & SYSTEM */}
      {tab === 'seo' ? (
        <form
          onSubmit={seoForm.handleSubmit((v) => submitSection('seo', v))}
          className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-xs"
        >
          <div>
            <h2 className="font-serif text-xl font-semibold text-fg">
              SEO Global, Analitik &amp; Pemeliharaan
            </h2>
            <p className="mt-1 text-xs text-fg-muted">
              Siap untuk domain produksi, Google Search Console, dan analitik privasi-first (Umami / Plausible).
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Canonical Base URL</label>
              <input {...seoForm.register('canonicalBaseUrl')} className={inputClass} />
            </div>
            <div className="md:col-span-2">
              <ImageUploadField
                label="Default OG Image (Thumbnail Share Media Sosial)"
                value={defaultOgImageVal ?? ''}
                onChange={(url) =>
                  seoForm.setValue('defaultOgImage', url, { shouldDirty: true })
                }
                preset="headline"
                altTextHint="Default Open Graph Nahdlatut Turats"
                helperText="Gambar bawaan (rasio 16:9) saat tautan portal dibagikan ke WhatsApp, X, atau Facebook."
                compact
              />
            </div>
            <div>
              <label className={labelClass}>Google Site Verification Token</label>
              <input {...seoForm.register('googleSiteVerification')} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Analytics Script URL (Umami / Plausible)</label>
              <input
                {...seoForm.register('analyticsScriptUrl')}
                placeholder="https://analytics.domainanda.id/script.js"
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Analytics Website ID</label>
              <input {...seoForm.register('analyticsWebsiteId')} className={inputClass} />
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 md:col-span-2 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <input
                type="checkbox"
                {...seoForm.register('maintenanceMode')}
                className="h-4 w-4 accent-amber-600"
              />
              Aktifkan Mode Pemeliharaan Publik (halaman /admin tetap bisa diakses)
            </label>
            <div className="md:col-span-2">
              <label className={labelClass}>Pesan Mode Pemeliharaan</label>
              <textarea rows={2} {...seoForm.register('maintenanceMessage')} className={textareaClass} />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={isPending}>
              <Save className="h-3.5 w-3.5" />
              Simpan Pengaturan SEO &amp; Sistem
            </Button>
          </div>
        </form>
      ) : null}

      <ConfirmDialog
        open={migrateConfirmOpen}
        onOpenChange={setMigrateConfirmOpen}
        tone="warning"
        title="Migrasi Semua Berkas Lokal ke Cloudflare R2?"
        description={`${initialStorage.localAssetsCount} berkas media lokal akan diunggah ke bucket R2, diverifikasi, lalu pointer database diperbarui. Tautan lama tetap aman lewat redirect otomatis.`}
        confirmLabel="Ya, Mulai Migrasi"
        loading={migrating}
        onConfirm={handleMigrateToR2}
      />
    </div>
  );
}
