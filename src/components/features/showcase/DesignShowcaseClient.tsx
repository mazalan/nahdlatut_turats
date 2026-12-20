'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Command,
  Layers,
  Palette,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { BookCover } from '@/components/features/maktabah/BookCover';
import { ChapterCartouche } from '@/components/features/maktabah/ZukhrufHeading';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState, FormField, StatCard } from '@/components/ui/Display';
import { Drawer, Modal } from '@/components/ui/Modal';
import {
  AnimatedCounter,
  FadeInUp,
  SlidingTabs,
  StaggerGrid,
  StaggerItem,
  type SlidingTabItem,
} from '@/components/ui/MotionPrimitives';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const ShowcaseCharts = dynamic(
  () => import('./ShowcaseCharts').then((m) => m.ShowcaseCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="skeleton-shimmer h-[340px] rounded-2xl lg:col-span-2" />
        <div className="skeleton-shimmer h-[300px] rounded-2xl" />
        <div className="skeleton-shimmer h-[300px] rounded-2xl" />
      </div>
    ),
  },
);

type ShowcaseTab =
  | 'tokens'
  | 'controls'
  | 'overlays'
  | 'table'
  | 'forms'
  | 'charts'
  | 'motion'
  | 'layouts';

const TABS: readonly SlidingTabItem<ShowcaseTab>[] = [
  { id: 'tokens', label: 'Tokens & Arab' },
  { id: 'controls', label: 'Buttons & Badges' },
  { id: 'overlays', label: 'Confirm & Toast' },
  { id: 'table', label: 'DataTable', badge: 10 },
  { id: 'forms', label: 'Forms & ⌘K' },
  { id: 'charts', label: 'Charts' },
  { id: 'motion', label: 'Motion' },
  { id: 'layouts', label: 'Layout Galeri' },
];

interface SampleRow {
  id: string;
  code: string;
  title: string;
  author: string;
  script: 'Arab' | 'Pegon' | 'Jawi' | 'Carakan';
  pages: number;
  status: 'published' | 'reviewing' | 'draft' | 'archived';
}

const SAMPLE_ROWS: SampleRow[] = [
  { id: 'r1', code: 'NT-10482', title: 'Kasyifatus Saja fi Syarhi Safinatin Naja', author: 'Syaikh Nawawi al-Bantani', script: 'Arab', pages: 312, status: 'published' },
  { id: 'r2', code: 'NT-10483', title: 'Siraj ath-Thalibin', author: 'Syaikh Ihsan Jampes', script: 'Arab', pages: 640, status: 'published' },
  { id: 'r3', code: 'NT-10484', title: 'Fath al-Qarib (Pegon Jawa)', author: 'Syamsuddin al-Ghazi', script: 'Pegon', pages: 218, status: 'reviewing' },
  { id: 'r4', code: 'NT-10485', title: 'Sabilal Muhtadin', author: 'Syaikh Arsyad al-Banjari', script: 'Jawi', pages: 412, status: 'published' },
  { id: 'r5', code: 'NT-10486', title: 'Manhaj Dzawin Nadzar', author: 'Syaikh Mahfudz at-Tarmasi', script: 'Arab', pages: 288, status: 'reviewing' },
  { id: 'r6', code: 'NT-10487', title: 'Risalah Ahlussunnah wal Jamaah', author: 'KH. Hasyim Asy’ari', script: 'Arab', pages: 96, status: 'published' },
  { id: 'r7', code: 'NT-10488', title: 'Tafsir al-Ibriz (Pegon)', author: 'KH. Bisri Mustofa', script: 'Pegon', pages: 510, status: 'draft' },
  { id: 'r8', code: 'NT-10489', title: 'Bidayatul Hidayah (Carakan)', author: 'Imam al-Ghazali', script: 'Carakan', pages: 144, status: 'draft' },
  { id: 'r9', code: 'NT-10490', title: 'Adabul Alim wal Muta’allim', author: 'KH. Hasyim Asy’ari', script: 'Arab', pages: 118, status: 'published' },
  { id: 'r10', code: 'NT-10491', title: 'Hidayatus Salikin', author: 'Syaikh Abdus Samad al-Palimbani', script: 'Jawi', pages: 364, status: 'archived' },
];

const STATUS_BADGE: Readonly<Record<SampleRow['status'], { label: string; tone: BadgeTone }>> = {
  published: { label: 'Terbit', tone: 'emerald' },
  reviewing: { label: 'Pentashihan', tone: 'gold' },
  draft: { label: 'Draf', tone: 'sky' },
  archived: { label: 'Arsip', tone: 'neutral' },
};

export function DesignShowcaseClient() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('tokens');
  const [confirmDangerOpen, setConfirmDangerOpen] = useState(false);
  const [confirmWarnOpen, setConfirmWarnOpen] = useState(false);
  const [confirmInfoOpen, setConfirmInfoOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerSide, setDrawerSide] = useState<'right' | 'bottom' | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [motionKey, setMotionKey] = useState(1);
  const [accordionOpen, setAccordionOpen] = useState<number>(0);
  const [switchOn, setSwitchOn] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [heroVariant, setHeroVariant] = useState<'bento' | 'editorial' | 'split'>('bento');

  const filteredTableData = useMemo(
    () =>
      statusFilter === 'ALL'
        ? SAMPLE_ROWS
        : SAMPLE_ROWS.filter((r) => r.status === statusFilter),
    [statusFilter],
  );

  const tableColumns = useMemo<LegacyColumnDef<SampleRow, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Kode',
        cell: ({ getValue }) => (
          <span className="font-mono text-[11px] font-semibold text-fg">
            {String(getValue())}
          </span>
        ),
      },
      {
        accessorKey: 'title',
        header: 'Judul Kitab / Naskah',
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-fg">{row.original.title}</p>
            <p className="text-[11px] text-fg-muted">{row.original.author}</p>
          </div>
        ),
      },
      {
        accessorKey: 'script',
        header: 'Aksara',
        cell: ({ getValue }) => <Badge tone="neutral">{String(getValue())}</Badge>,
      },
      {
        accessorKey: 'pages',
        header: 'Halaman',
        cell: ({ getValue }) => (
          <span className="font-mono tabular-nums">{String(getValue())}</span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const meta = STATUS_BADGE[row.original.status];
          return (
            <Badge tone={meta.tone} dot>
              {meta.label}
            </Badge>
          );
        },
      },
      {
        id: 'actions',
        header: 'Aksi',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => toast.info(`Membuka pratinjau ${row.original.code}`)}
            >
              Detail
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-rose-600 hover:bg-rose-500/10 hover:text-rose-700"
              aria-label={`Hapus ${row.original.title}`}
              onClick={() => setConfirmDangerOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="mx-auto max-w-[1360px] space-y-6 px-5 py-8">
      {/* Header Banner */}
      <FadeInUp className="hero-pattern relative overflow-hidden rounded-3xl border border-gold-400/35 p-6 text-parchment-50 shadow-lg sm:p-8">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge tone="gold" dot>
                Living Design System · v4
              </Badge>
              <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-semibold">
                noindex · Referensi Internal
              </span>
            </div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              Pusat Komponen &amp; Galeri Layout Nahdlatut Turats
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-parchment-50/80">
              Uji langsung seluruh komponen interaktif, Dark Mode (<em>Parchment</em> ↔{' '}
              <em>Emerald Obsidian</em>), animasi spring, TanStack DataTable, Command Palette{' '}
              <kbd className="rounded bg-white/15 px-1.5 py-0.5 text-[11px]">⌘K</kbd>, grafik
              Recharts, dan variasi layout halaman sebelum diterapkan menyeluruh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="gold" size="sm" onClick={() => setCmdOpen(true)}>
              <Command className="h-3.5 w-3.5" />
              Buka ⌘K
            </Button>
            <ThemeToggle className="border-white/25 bg-white/10 text-parchment-50 hover:bg-white/20" />
            <Link href="/admin">
              <Button
                variant="outline"
                size="sm"
                className="border-white/25 text-parchment-50 hover:bg-white/15 hover:text-white"
              >
                Ke Admin
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </FadeInUp>

      {/* Sliding Navigation Tabs */}
      <div className="overflow-x-auto pb-1">
        <SlidingTabs items={TABS} value={activeTab} onChange={setActiveTab} layoutId="showcase-nav" />
      </div>

      {/* SECTION 1: TOKENS & TYPOGRAPHY */}
      {activeTab === 'tokens' ? (
        <FadeInUp className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { name: 'Canvas', css: 'bg-canvas border-line', desc: 'Parchment / Deep Obsidian' },
              { name: 'Surface Card', css: 'bg-surface border-line', desc: 'Pure White / Obsidian Surface' },
              { name: 'Elevated Surface', css: 'bg-surface-elevated border-line', desc: 'Header tabel & tab strip' },
              { name: 'Brand Accent', css: 'bg-brand border-transparent text-brand-fg', desc: 'Zamrud Tua / Emerald Neon Lembut' },
            ].map((sw) => (
              <div key={sw.name} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
                <div className={`h-20 border-b ${sw.css}`} />
                <div className="p-3.5">
                  <strong className="block text-sm font-semibold text-fg">{sw.name}</strong>
                  <span className="text-xs text-fg-muted">{sw.desc}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-accent-gold uppercase">
                <Palette className="h-3.5 w-3.5" />
                Skala Tipografi Latin
              </div>
              <p className="font-display text-4xl font-bold text-fg">Cormorant Display Title</p>
              <p className="font-serif text-2xl font-semibold text-fg">
                Newsreader — Judul Editorial &amp; Kitab
              </p>
              <p className="text-sm leading-relaxed text-fg-secondary">
                Plus Jakarta Sans — antarmuka admin, tabel, formulir, dan teks bacaan UI yang
                tajam, nyaman di mata, dan responsif di berbagai kepadatan piksel.
              </p>
              <p className="font-mono text-xs text-fg-muted">
                tabular-nums: 7.300 kitab · 3.192 pengarang · NT-10482 · 2026-12-20
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
              <div className="mb-3 text-xs font-bold tracking-wider text-accent-gold uppercase">
                Tipografi Arab RTL &amp; Ornamen Zukhruf
              </div>
              <div dir="rtl" lang="ar" className="space-y-2">
                <ChapterCartouche
                  title="كتاب أحكام الطهارة"
                  fontSize={18}
                  colors={{
                    paperText: 'text-fg',
                    paperMuted: 'text-fg-muted',
                    matanText: 'text-fg',
                    rule: 'border-line',
                  }}
                />
                <p className="font-arab text-justify text-lg leading-[2.05] text-fg-secondary">
                  فقال: <strong className="text-fg">(المياهُ التي يجوز)</strong> أي يصحُّ{' '}
                  <strong className="text-fg">(التطهير بها سبعُ مِياه)</strong> على ما ورد في قوله
                  تعالى <span className="font-semibold text-brand">﴿وَأَنْزَلْنَا مِنَ السَّمَاءِ مَاءً طَهُورًا﴾</span>.
                </p>
              </div>
            </div>
          </div>
        </FadeInUp>
      ) : null}

      {/* SECTION 2: BUTTONS, BADGES, ACCORDION */}
      {activeTab === 'controls' ? (
        <FadeInUp className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-5 rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="font-serif text-xl font-semibold text-fg">Varian Tombol</h2>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="primary">Primary Zamrud</Button>
              <Button variant="gold">Gold Aksen</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
              <Button variant="primary" loading>
                Menyimpan…
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
              <Button size="sm">Kecil (sm)</Button>
              <Button size="md">Sedang (md)</Button>
              <Button size="lg">Besar (lg)</Button>
              <Button size="icon" variant="outline" aria-label="Notifikasi">
                <Bell className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-5 rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="font-serif text-xl font-semibold text-fg">Status Badge Semantik</h2>
            <div className="flex flex-wrap gap-2">
              <Badge tone="emerald" dot>Terbit &amp; Tersahihkan</Badge>
              <Badge tone="gold" dot>Menunggu Kurasi</Badge>
              <Badge tone="sky" dot>Draf Redaksi</Badge>
              <Badge tone="amber" dot>Memproses OCR</Badge>
              <Badge tone="rose" dot>Ditolak / Gagal</Badge>
              <Badge tone="neutral">Arsip Lokal</Badge>
            </div>
            <div className="space-y-2 border-t border-line pt-4">
              {[
                { q: 'Mengapa ConfirmDialog wajib di Admin?', a: 'Menghindari penghapusan data tidak sengaja dengan fokus-trap keyboard, pesan dampak jelas, dan opsi ketik-konfirmasi.' },
                { q: 'Apakah Dark Mode aman untuk mata pembaca lama?', a: 'Palet Emerald Obsidian menggunakan hijau-gelap hangat (#0a1210) dan teks gading (#ece6d8) sehingga nyaman tanpa kontras hitam-putih menyilaukan.' },
              ].map((item, idx) => (
                <div key={item.q} className="overflow-hidden rounded-xl border border-line">
                  <button
                    type="button"
                    onClick={() => setAccordionOpen(accordionOpen === idx ? -1 : idx)}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-xs font-semibold text-fg hover:bg-surface-soft"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${accordionOpen === idx ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {accordionOpen === idx ? (
                    <div className="border-t border-line bg-surface-soft px-4 py-3 text-xs leading-relaxed text-fg-muted">
                      {item.a}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            <EmptyState
              icon={<Layers className="h-6 w-6" />}
              title="Contoh Komponen Empty State"
              description="Digunakan ketika filter pencarian atau modul admin baru belum memiliki baris data, dilengkapi tombol ajakan aksi yang jelas."
              action={
                <Button variant="primary" size="sm" onClick={() => toast.success('Membuka formulir tambah data!')}>
                  Tambah Data Pertama
                </Button>
              }
            />
          </div>
        </FadeInUp>
      ) : null}

      {/* SECTION 3: OVERLAYS, CONFIRM & TOAST */}
      {activeTab === 'overlays' ? (
        <FadeInUp className="grid gap-5 md:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="font-serif text-xl font-semibold text-fg">
              ConfirmDialog (Pengganti <code>window.confirm</code>)
            </h2>
            <p className="text-xs text-fg-muted">
              A11y Radix AlertDialog lengkap dengan varian tingkat risiko dan validasi ketik-konfirmasi.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="danger" size="sm" onClick={() => setConfirmDangerOpen(true)}>
                Uji Hapus (Type-to-Confirm)
              </Button>
              <Button variant="gold" size="sm" onClick={() => setConfirmWarnOpen(true)}>
                Uji Peringatan Async
              </Button>
              <Button variant="primary" size="sm" onClick={() => setConfirmInfoOpen(true)}>
                Uji Konfirmasi Terbit
              </Button>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="font-serif text-xl font-semibold text-fg">Modal &amp; Slide-Over Drawer</h2>
            <p className="text-xs text-fg-muted">
              Cocok untuk form detail, kurasi cepat, maupun bottom-sheet filter di mobile PWA.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" size="sm" onClick={() => setModalOpen(true)}>
                Buka Modal Form
              </Button>
              <Button variant="outline" size="sm" onClick={() => setDrawerSide('right')}>
                Drawer Kanan
              </Button>
              <Button variant="outline" size="sm" onClick={() => setDrawerSide('bottom')}>
                Bottom Sheet Mobile
              </Button>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-xs md:col-span-2">
            <h2 className="font-serif text-xl font-semibold text-fg">Notifikasi Toast (Sonner)</h2>
            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="primary"
                size="sm"
                onClick={() => toast.success('Data manuskrip berhasil disimpan & diaudit.')}
              >
                Toast Sukses
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => toast.error('Gagal menghubungi endpoint Vision AI (HTTP 503).')}
              >
                Toast Error
              </Button>
              <Button
                variant="gold"
                size="sm"
                onClick={() => toast.warning('MFA/2FA belum diaktifkan pada akun ini.')}
              >
                Toast Peringatan
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const p = new Promise<string>((resolve) =>
                    setTimeout(() => resolve('12 halaman tersinkron'), 1400),
                  );
                  toast.promise(p, {
                    loading: 'Menyinkronkan halaman kitab…',
                    success: (msg) => `Selesai: ${msg}`,
                    error: 'Gagal sinkronisasi.',
                  });
                }}
              >
                Toast Promise Async
              </Button>
            </div>
          </div>
        </FadeInUp>
      ) : null}

      {/* SECTION 4: TANSTACK DATATABLE */}
      {activeTab === 'table' ? (
        <FadeInUp className="space-y-4">
          <DataTable
            data={filteredTableData}
            columns={tableColumns}
            enableRowSelection
            defaultPageSize={5}
            searchPlaceholder="Cari kode, judul kitab, atau ulama…"
            toolbarSlot={
              <div className="flex flex-wrap gap-1">
                {['ALL', 'published', 'reviewing', 'draft', 'archived'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      statusFilter === st
                        ? 'border-brand bg-brand text-brand-fg'
                        : 'border-line bg-surface text-fg-secondary hover:border-line-strong'
                    }`}
                  >
                    {st === 'ALL' ? 'Semua' : STATUS_BADGE[st as SampleRow['status']].label}
                  </button>
                ))}
              </div>
            }
            bulkActions={(selected, clear) => (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  toast.success(`${selected.length} naskah ditandai terverifikasi.`);
                  clear();
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verifikasi Massal
              </Button>
            )}
            csvExport={{
              fileName: 'showcase-manuskrip',
              columns: [
                { header: 'Kode', accessor: (r) => r.code },
                { header: 'Judul', accessor: (r) => r.title },
                { header: 'Pengarang', accessor: (r) => r.author },
                { header: 'Aksara', accessor: (r) => r.script },
                { header: 'Halaman', accessor: (r) => r.pages },
                { header: 'Status', accessor: (r) => r.status },
              ],
            }}
          />
        </FadeInUp>
      ) : null}

      {/* SECTION 5: FORMS & COMMAND PALETTE */}
      {activeTab === 'forms' ? (
        <FadeInUp className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="font-serif text-xl font-semibold text-fg">Kontrol Formulir Premium</h2>
            <FormField label="Judul Latin" htmlFor="sc-latin" required hint="Digunakan untuk URL slug & SEO metadata.">
              <input
                id="sc-latin"
                type="text"
                defaultValue="Kasyifatus Saja fi Syarhi Safinatin Naja"
                className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </FormField>
            <FormField label="Judul Arab (RTL)" htmlFor="sc-ar" required>
              <input
                id="sc-ar"
                dir="rtl"
                lang="ar"
                type="text"
                defaultValue="كاشفة السجا في شرح سفينة النجا"
                className="font-arab h-11 w-full rounded-xl border border-line bg-surface-soft px-3 text-right text-lg text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </FormField>
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface-soft px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-fg">Kunci Pentashihan Lokal</p>
                <p className="text-[11px] text-fg-muted">Cegah sinkronisasi menimpa teks yang sudah ditashih.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={switchOn}
                onClick={() => setSwitchOn((v) => !v)}
                className={`relative h-6 w-11 cursor-pointer rounded-full transition-colors ${
                  switchOn ? 'bg-brand' : 'bg-line'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    switchOn ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="font-serif text-xl font-semibold text-fg">Dropzone &amp; Command Palette</h2>
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line-strong/60 bg-surface-soft px-6 py-9 text-center">
              <Upload className="mb-2 h-8 w-8 text-accent-gold" />
              <p className="text-xs font-semibold text-fg">Tarik &amp; lepaskan PDF kitab atau gambar scan</p>
              <p className="mt-1 text-[11px] text-fg-muted">WebP/JPEG/PNG/PDF · Diverifikasi magic bytes server</p>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface-elevated p-4">
              <div>
                <p className="text-xs font-semibold text-fg">Navigasi Instan Global (⌘K)</p>
                <p className="text-[11px] text-fg-muted">Cari menu Admin, halaman Publik, atau utilitas dalam 1 ketikan.</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => setCmdOpen(true)}>
                <Command className="h-3.5 w-3.5" />
                Coba ⌘K
              </Button>
            </div>
          </div>
        </FadeInUp>
      ) : null}

      {/* SECTION 6: RECHARTS */}
      {activeTab === 'charts' ? (
        <FadeInUp>
          <ShowcaseCharts />
        </FadeInUp>
      ) : null}

      {/* SECTION 7: MOTION */}
      {activeTab === 'motion' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-fg-muted">
              Staggered spring reveal &amp; AnimatedCounter menghormati pengaturan <code>prefers-reduced-motion</code>.
            </p>
            <Button variant="outline" size="sm" onClick={() => setMotionKey((k) => k + 1)}>
              <RefreshCw className="h-3.5 w-3.5" />
              Putar Ulang Animasi
            </Button>
          </div>
          <StaggerGrid key={motionKey} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Kitab Terindeks', num: 7300, suffix: '+', hint: '84,8% korpus Turath', icon: <BookOpen className="h-4 w-4" /> },
              { label: 'Ulama Nusantara', num: 1820, suffix: '+', hint: '38 provinsi terdata', icon: <Users className="h-4 w-4" /> },
              { label: 'Manuskrip Kuno', num: 12450, suffix: '+', hint: 'Pegon · Arab · Jawi', icon: <ScrollText className="h-4 w-4" /> },
              { label: 'Audit Keamanan', num: 99, suffix: '%', hint: 'OWASP + MFA aktif', icon: <ShieldCheck className="h-4 w-4" /> },
            ].map((item) => (
              <StaggerItem key={item.label}>
                <StatCard
                  label={item.label}
                  value={<AnimatedCounter value={item.num} suffix={item.suffix} />}
                  hint={item.hint}
                  icon={item.icon}
                  trend={{ text: '↑ Aktif', positive: true }}
                />
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      ) : null}

      {/* SECTION 8: LAYOUT GALERI */}
      {activeTab === 'layouts' ? (
        <FadeInUp className="space-y-6">
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-fg">Variasi Hero Halaman Publik</h2>
                <p className="text-xs text-fg-muted">Klik untuk membandingkan 3 komposisi visual.</p>
              </div>
              <SlidingTabs
                items={[
                  { id: 'bento', label: 'Hero Bento' },
                  { id: 'editorial', label: 'Editorial Center' },
                  { id: 'split', label: 'Split Manuscript' },
                ]}
                value={heroVariant}
                onChange={setHeroVariant}
                layoutId="hero-variant-tab"
              />
            </div>

            {heroVariant === 'bento' ? (
              <div className="grid gap-3 rounded-2xl border border-line bg-surface-soft p-4 md:grid-cols-3">
                <div className="hero-pattern flex flex-col justify-between rounded-2xl p-6 text-parchment-50 md:col-span-2">
                  <span className="text-[11px] font-bold tracking-wider text-gold-300 uppercase">Khazanah Nusantara</span>
                  <h3 className="font-serif mt-4 text-2xl font-semibold sm:text-3xl">
                    Menghubungkan Sanad, Merawat Turats Ulama
                  </h3>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button variant="gold" size="sm">Jelajahi Maktabah</Button>
                    <Button variant="outline" size="sm" className="border-white/25 text-white hover:bg-white/10">Direktori Ulama</Button>
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <div className="flex-1 rounded-2xl border border-line bg-surface p-4">
                    <p className="text-[11px] font-bold text-accent-gold uppercase">Statistik Live</p>
                    <p className="font-serif mt-1 text-2xl font-semibold text-fg">7.300+ Kitab</p>
                  </div>
                  <div className="flex-1 rounded-2xl border border-line bg-brand-soft p-4">
                    <p className="text-[11px] font-bold text-brand uppercase">Studio Digitalisasi</p>
                    <p className="mt-1 text-xs text-fg-secondary">Vision AI OCR Arab, Pegon &amp; Jawi</p>
                  </div>
                </div>
              </div>
            ) : heroVariant === 'editorial' ? (
              <div className="rounded-2xl border border-line bg-surface-soft px-6 py-12 text-center">
                <Badge tone="gold" dot>Edisi Digitalisasi</Badge>
                <h3 className="font-serif mx-auto mt-3 max-w-2xl text-3xl font-semibold text-fg">
                  Perpustakaan Klasik &amp; Ensiklopedi Ulama Nusantara
                </h3>
                <p className="mx-auto mt-2 max-w-xl text-xs text-fg-muted">
                  Satu pencarian terpadu untuk 8.609 kitab klasik, biografi ulama, dan katalog manuskrip pesantren.
                </p>
                <div className="mx-auto mt-5 flex max-w-md items-center gap-2 rounded-full border border-line bg-surface p-1.5 shadow-sm">
                  <input
                    readOnly
                    value="Cari Kasyifatus Saja, Nawawi al-Bantani..."
                    className="flex-1 bg-transparent px-3 text-xs text-fg-muted outline-none"
                  />
                  <Button size="sm" className="rounded-full">Cari</Button>
                </div>
              </div>
            ) : (
              <div className="grid items-center gap-6 rounded-2xl border border-line bg-surface-soft p-6 md:grid-cols-2">
                <div className="space-y-3">
                  <Sparkles className="h-5 w-5 text-accent-gold" />
                  <h3 className="font-serif text-2xl font-semibold text-fg">
                    Pengalaman Baca Kitab Layaknya Cetakan Asli
                  </h3>
                  <p className="text-xs leading-relaxed text-fg-muted">
                    Layout 2 halaman kanan-ke-kiri dengan animasi balik halaman 3D, kartus Zukhruf, auto-bold matan mamzuj, dan toggle harakat instan.
                  </p>
                  <Button variant="primary" size="sm">Buka Reader</Button>
                </div>
                <div className="mx-auto w-full max-w-[200px]">
                  <BookCover
                    compact
                    titleAr="فتح القريب المجيب"
                    titleLatin="Fath al-Qarib"
                    authorNameAr="شمس الدين الغزي"
                    authorNameLatin="Syaikh Ibn Qasim al-Ghazi"
                    categoryLabel="Fikih Syafi’i"
                    theme="emerald"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Card Archetypes */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(['emerald', 'maroon', 'navy', 'leather'] as const).map((theme, idx) => (
              <div key={theme} className="group rounded-2xl border border-line bg-surface p-4 shadow-xs transition hover:border-line-strong">
                <BookCover
                  compact
                  titleAr={['كاشفة السجا', 'صحيح البخاري', 'إحياء علوم الدين', 'الألفية'][idx] ?? 'كتاب'}
                  titleLatin={['Kasyifatus Saja', 'Shahih al-Bukhari', 'Ihya Ulumiddin', 'Alfiyyah'][idx] ?? 'Kitab'}
                  authorNameAr={['النووي البنتني', 'الإمام البخاري', 'الإمام الغزالي', 'ابن مالك'][idx] ?? 'المؤلف'}
                  authorNameLatin="Ulama Klasik"
                  categoryLabel={['Fikih', 'Hadis', 'Tasawuf', 'Nahwu'][idx] ?? 'Turats'}
                  theme={theme}
                />
                <p className="mt-3 text-xs font-semibold text-fg capitalize">Tema Sampul: {theme}</p>
              </div>
            ))}
          </div>
        </FadeInUp>
      ) : null}

      {/* Interactive Overlays */}
      <ConfirmDialog
        open={confirmDangerOpen}
        onOpenChange={setConfirmDangerOpen}
        title="Hapus Data Permanen?"
        description="Tindakan ini tidak dapat dibatalkan. Seluruh halaman transkripsi dan riwayat terkait akan ikut terhapus dari sistem."
        tone="danger"
        confirmTextMatch="HAPUS"
        confirmLabel="Hapus Permanen"
        onConfirm={() => {
          toast.success('Konfirmasi danger berhasil dieksekusi (simulasi).');
        }}
      />

      <ConfirmDialog
        open={confirmWarnOpen}
        onOpenChange={setConfirmWarnOpen}
        title="Reset Cache Terjemahan AI?"
        description="Simulasi proses async selama 1 detik sebelum dialog menutup otomatis."
        tone="warning"
        confirmLabel="Ya, Reset"
        onConfirm={async () => {
          await new Promise((r) => setTimeout(r, 900));
          toast.success('Cache terjemahan berhasil di-reset (simulasi).');
        }}
      />

      <ConfirmDialog
        open={confirmInfoOpen}
        onOpenChange={setConfirmInfoOpen}
        title="Terbitkan ke Maktabah Publik?"
        description="Kitab akan langsung tayang di /kitab dengan tata letak kertas putih modern dan auto-TOC Fihris."
        tone="info"
        confirmLabel="Terbitkan Sekarang"
        onConfirm={() => {
          toast.success('Kitab berhasil diterbitkan (simulasi).');
        }}
      />

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Formulir Modal Profesional"
        description="Fokus-trap otomatis, tombol ESC, scroll internal rapi, dan adaptif Light/Dark."
        size="lg"
      >
        <div className="space-y-4 text-xs">
          <FormField label="Nama Lengkap" required>
            <input
              type="text"
              placeholder="Dr. KH. Ahmad Fauzi"
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-fg outline-none focus:border-brand"
            />
          </FormField>
          <FormField label="Catatan Kurasi">
            <textarea
              rows={3}
              placeholder="Tulis catatan pentashihan atau referensi kolofon…"
              className="w-full rounded-xl border border-line bg-surface-soft p-3 text-fg outline-none focus:border-brand"
            />
          </FormField>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Tutup
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setModalOpen(false);
                toast.success('Data modal tersimpan!');
              }}
            >
              Simpan Perubahan
            </Button>
          </div>
        </div>
      </Modal>

      <Drawer
        open={drawerSide !== null}
        onOpenChange={(open) => {
          if (!open) setDrawerSide(null);
        }}
        side={drawerSide ?? 'right'}
        title={drawerSide === 'bottom' ? 'Filter Mobile (Bottom Sheet)' : 'Panel Detail Samping'}
        description="Ideal untuk inspeksi detail pesanan, kurasi kontributor, dan filter responsif."
      >
        <div className="space-y-3 text-xs text-fg-secondary">
          <p>
            Panel slide-over ini memakai <code>@radix-ui/react-dialog</code> dengan dukungan layar sentuh, keyboard ESC, dan kontras penuh di Light &amp; Dark mode.
          </p>
          <Button variant="primary" size="sm" onClick={() => setDrawerSide(null)}>
            Selesai
          </Button>
        </div>
      </Drawer>

      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  );
}
