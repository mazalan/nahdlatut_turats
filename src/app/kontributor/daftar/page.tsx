import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, BookMarked, CheckCircle2, FileSearch, ShieldCheck, UserCheck } from 'lucide-react';
import { ContributorWizardClient } from '@/components/features/ContributorWizardClient';
import { AppearanceControl } from '@/components/ui/AppearanceControl';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export const metadata: Metadata = {
  title: 'Pendaftaran Kontributor Turats',
  description:
    'Bergabung sebagai peneliti, filolog, transkriptor Pegon/Jawi, atau penulis biografi ulama Nusantara.',
  alternates: { canonical: '/kontributor/daftar' },
};

const STEPS = [
  { icon: FileSearch, title: 'Daftar Online', desc: 'Validasi Zod & unggah sampel' },
  { icon: BookMarked, title: 'Review Tim Ahli', desc: 'Estimasi 3–5 hari kerja' },
  { icon: UserCheck, title: 'Verifikasi Sanad', desc: 'Pengecekan portofolio & bidang' },
  { icon: CheckCircle2, title: 'Akun Aktif', desc: 'Akses workspace & redaksi' },
] as const;

export default function ContributorSignupPage() {
  return (
    <div className="relative flex min-h-dvh flex-col bg-canvas text-fg">
      {/* Subtle matching header (mirrors /login visual harmony) */}
      <header className="relative z-10 flex items-center justify-between gap-3 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-3 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-brand transition hover:opacity-85"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold-400/70 bg-emerald-950 text-lg text-gold-300 shadow-xs">
            ۞
          </span>
          <div className="leading-tight">
            <span className="font-display block text-base font-bold tracking-wider sm:text-lg">
              NAHDLATUT TURATS
            </span>
            <span className="hidden text-[10px] text-fg-muted sm:block">
              Portal Kolaborasi Khazanah Nusantara
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-fg transition hover:border-line-strong hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Kembali ke Login</span>
            <span className="sm:hidden">Login</span>
          </Link>
          <AppearanceControl />
          <ThemeToggle />
        </div>
      </header>

      {/* Subtle emerald crest backdrop accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-brand-soft/60 to-transparent"
      />

      {/* Centered calm studio */}
      <main className="relative z-10 mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center justify-center px-4 pt-4 pb-[max(36px,env(safe-area-inset-bottom))] sm:px-6">
        <div className="mb-6 text-center">
          <p lang="ar" dir="rtl" className="font-arab text-xl text-accent-gold sm:text-2xl">
            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
          </p>
          <h1 className="font-serif mt-1.5 text-2xl font-semibold tracking-tight text-fg sm:text-[34px]">
            Daftar Sebagai Kontributor Turats
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-fg-muted sm:text-sm">
            Mari bersama merawat sanad, mendigitalisasi manuskrip, dan mendokumentasikan khazanah
            ulama Nusantara dengan ruang kerja redaksi yang nyaman dan aman.
          </p>
        </div>

        <div className="w-full">
          <ContributorWizardClient />
        </div>

        {/* Clean 4-step verification strip below card */}
        <section
          aria-label="Alur verifikasi kontributor"
          className="mt-6 grid w-full grid-cols-2 gap-2.5 sm:grid-cols-4"
        >
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="flex flex-col items-start rounded-2xl border border-line bg-surface/90 p-3 text-left"
              >
                <div className="mb-1.5 flex w-full items-center justify-between">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-mono text-[10px] font-bold text-fg-muted">
                    0{idx + 1}
                  </span>
                </div>
                <p className="text-[11.5px] font-semibold text-fg">{step.title}</p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-fg-muted">{step.desc}</p>
              </div>
            );
          })}
        </section>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-fg-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-brand" />
          Dilindungi validasi Zod ketat, enkripsi HTTPS, dan kurasi manual tim Nahdlatut Turats.
        </p>
      </main>
    </div>
  );
}
