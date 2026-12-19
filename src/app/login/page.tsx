import type { Metadata } from 'next';
import Link from 'next/link';
import { LoginClient } from '@/components/features/LoginClient';

export const metadata: Metadata = {
  title: 'Masuk & Verifikasi 2FA',
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="hero-pattern flex flex-col justify-between border-b-2 border-gold-500/45 p-8 text-parchment-50 lg:border-r-2 lg:border-b-0 lg:p-12">
        <Link
          href="/"
          className="font-display text-xl font-bold tracking-wider text-gold-300"
        >
          NAHDLATUT TURATS
        </Link>
        <div className="my-10">
          <p lang="ar" dir="rtl" className="font-arab mb-2 text-3xl text-gold-300">
            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
          </p>
          <h1 className="font-serif text-3xl leading-tight font-semibold sm:text-4xl">
            Portal Aman Multi-Role &amp; Kurasi Khazanah
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-parchment-50/80">
            Dilindungi autentikasi berlapis: Better Auth, TOTP MFA wajib admin, cookie
            HttpOnly/Secure/SameSite, Zod allow-list, rate limiting Redis, dan audit log.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-gold-400/40 bg-emerald-950/50 px-3 py-1">
            <strong className="text-gold-300">RBAC</strong> 6 Level Role
          </span>
          <span className="rounded-full border border-gold-400/40 bg-emerald-950/50 px-3 py-1">
            <strong className="text-gold-300">MFA</strong> Wajib Admin
          </span>
          <span className="rounded-full border border-gold-400/40 bg-emerald-950/50 px-3 py-1">
            <strong className="text-gold-300">HSTS</strong> TLS Strict
          </span>
        </div>
      </section>

      <section className="flex items-center justify-center bg-parchment-100 p-6">
        <LoginClient />
      </section>
    </div>
  );
}
