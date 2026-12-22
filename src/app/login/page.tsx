import type { Metadata } from 'next';
import Link from 'next/link';
import { LoginClient } from '@/components/features/LoginClient';
import { AppearanceControl } from '@/components/ui/AppearanceControl';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { isGoogleOAuthConfigured } from '@/lib/auth';
import { countTotalUsers } from '@/lib/dal/rbac';
import { sanitizeNextPath } from '@/lib/security/redirect';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Masuk & Daftar Akun',
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [sp, totalUsers] = await Promise.all([searchParams, countTotalUsers()]);
  const safeNext = sanitizeNextPath(sp.next, '/admin');
  const googleEnabled = isGoogleOAuthConfigured();

  return (
    <div className="relative flex min-h-dvh flex-col bg-canvas lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Safe-area top controls */}
      <div className="fixed top-[max(14px,env(safe-area-inset-top))] right-4 z-20 flex items-center gap-2">
        <AppearanceControl className="border-gold-400/35 bg-emerald-950/60 text-parchment-50 backdrop-blur lg:border-line lg:bg-surface lg:text-fg" />
        <ThemeToggle className="border-gold-400/35 bg-emerald-950/60 text-parchment-50 backdrop-blur lg:border-line lg:bg-surface lg:text-fg" />
      </div>

      {/* Mobile compact brand crest header + Desktop editorial side panel */}
      <section className="hero-pattern relative flex flex-col justify-between px-5 pt-[max(18px,env(safe-area-inset-top))] pb-11 text-parchment-50 lg:border-r-2 lg:border-gold-500/45 lg:p-12">
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-2.5 text-gold-300 transition hover:opacity-90"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold-400/60 bg-emerald-900/70 text-lg">
            ۞
          </span>
          <span className="font-display text-lg font-bold tracking-wider sm:text-xl">
            NAHDLATUT TURATS
          </span>
        </Link>

        {/* Mobile compact tagline */}
        <div className="mt-5 text-center lg:hidden">
          <p lang="ar" dir="rtl" className="font-arab text-xl text-gold-300">
            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
          </p>
          <h1 className="font-serif mt-1 text-2xl font-semibold leading-snug">
            Masuk ke Workspace
          </h1>
          <p className="mx-auto mt-1 max-w-xs text-xs text-parchment-50/75">
            Akses kurasi manuskrip, maktabah, dan redaksi dengan perlindungan MFA/2FA.
          </p>
        </div>

        {/* Desktop full editorial panel */}
        <div className="my-10 hidden lg:block">
          <p lang="ar" dir="rtl" className="font-arab mb-2 text-3xl text-gold-300">
            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
          </p>
          <h1 className="font-serif text-4xl leading-tight font-semibold">
            Portal Aman Multi-Role &amp; Kurasi Khazanah
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-parchment-50/80">
            Dilindungi autentikasi berlapis: Better Auth, TOTP MFA wajib admin, Next.js Proxy +
            DAL verification, cookie HttpOnly/Secure/SameSite, Zod allow-list, dan audit log.
          </p>
        </div>

        <div className="hidden flex-wrap gap-2 text-xs lg:flex">
          <span className="rounded-full border border-gold-400/40 bg-emerald-950/50 px-3 py-1">
            <strong className="text-gold-300">RBAC</strong> 6 Level Role
          </span>
          <span className="rounded-full border border-gold-400/40 bg-emerald-950/50 px-3 py-1">
            <strong className="text-gold-300">MFA</strong> TOTP QR Code
          </span>
          <span className="rounded-full border border-gold-400/40 bg-emerald-950/50 px-3 py-1">
            <strong className="text-gold-300">HSTS</strong> TLS Strict
          </span>
        </div>
      </section>

      {/* Mobile bottom-sheet style overlap card / Desktop centered card */}
      <section className="relative z-10 -mt-6 flex flex-1 flex-col items-center justify-start rounded-t-3xl bg-canvas px-4 pt-5 pb-[max(24px,env(safe-area-inset-bottom))] sm:px-6 lg:mt-0 lg:justify-center lg:rounded-none lg:p-8">
        <LoginClient
          nextPath={safeNext}
          showSetupHint={totalUsers === 0}
          googleEnabled={googleEnabled}
        />

        {/* Subtle security badges below card on mobile */}
        <div className="mt-5 flex flex-wrap justify-center gap-2 text-[11px] text-fg-muted lg:hidden">
          <span className="rounded-full border border-line bg-surface px-2.5 py-1">
            RBAC 6 Level
          </span>
          <span className="rounded-full border border-line bg-surface px-2.5 py-1">
            MFA TOTP QR
          </span>
          <span className="rounded-full border border-line bg-surface px-2.5 py-1">
            Audit Log
          </span>
        </div>
      </section>
    </div>
  );
}
