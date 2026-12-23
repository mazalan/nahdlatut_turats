import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SetupClient } from '@/components/features/SetupClient';
import { BrandWordmark } from '@/components/ui/BrandLogo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { countTotalUsers } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Setup Super Admin Pertama',
  robots: { index: false, follow: false },
};

export default async function SetupPage() {
  const totalUsers = await countTotalUsers();

  // Permanently lock `/setup` as soon as at least 1 user exists.
  if (totalUsers !== null && totalUsers > 0) {
    notFound();
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="fixed top-5 right-5">
        <ThemeToggle />
      </div>

      <Link
        href="/"
        className="mb-6 inline-flex items-center transition hover:opacity-90"
        aria-label="Beranda Nahdlatut Turats"
      >
        <BrandWordmark imgClassName="h-10 sm:h-12" />
      </Link>

      {totalUsers === null ? (
        <div className="w-full max-w-md rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center text-xs text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
          <h1 className="font-serif text-xl font-semibold">Database Belum Terhubung</h1>
          <p className="mt-2 leading-relaxed">
            Pastikan PostgreSQL aktif dan sudah menjalankan <code>bun run db:migrate</code> serta{' '}
            <code>bun run db:seed</code> sebelum membuat akun Super Admin pertama.
          </p>
        </div>
      ) : (
        <SetupClient />
      )}
    </div>
  );
}
