import type { Metadata } from 'next';
import Link from 'next/link';
import { ContributorWizardClient } from '@/components/features/ContributorWizardClient';

export const metadata: Metadata = {
  title: 'Pendaftaran Kontributor Turats',
  description:
    'Bergabung sebagai peneliti, filolog, transkriptor Pegon/Jawi, atau penulis biografi ulama Nusantara.',
  alternates: { canonical: '/kontributor/daftar' },
};

export default function ContributorSignupPage() {
  return (
    <>
      <section className="hero-pattern border-b-2 border-gold-500/45 py-11 text-parchment-50">
        <div className="mx-auto max-w-[1320px] px-5">
          <div className="mb-2 text-xs text-parchment-50/75">
            <Link href="/" className="hover:text-gold-300">
              Beranda
            </Link>{' '}
            › <span>Pendaftaran Kontributor</span>
          </div>
          <h1 className="font-serif text-[30px] font-semibold tracking-tight sm:text-[40px]">
            Bergabung Sebagai Kontributor Turats
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-parchment-50/80">
            Mari bersama melestarikan sanad, mendokumentasikan manuskrip, dan menyebarkan khazanah
            keilmuan ulama Nusantara.
          </p>
        </div>
      </section>

      <main className="mx-auto grid max-w-[1320px] gap-6 px-5 py-9 lg:grid-cols-[1fr_300px]">
        <ContributorWizardClient />
        <aside className="space-y-5">
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 text-xs leading-relaxed text-ink-700">
            <h2 className="font-serif mb-2.5 text-lg font-semibold text-emerald-950">
              Alur Verifikasi
            </h2>
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>Daftar Online (validasi Zod)</li>
              <li>Review Tim Ahli (3–5 hari)</li>
              <li>Verifikasi Sanad / Portofolio</li>
              <li>Akun Kontributor Aktif</li>
            </ol>
          </div>
        </aside>
      </main>
    </>
  );
}
