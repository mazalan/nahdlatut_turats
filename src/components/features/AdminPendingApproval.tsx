import Link from 'next/link';
import { Clock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SignOutButton } from '@/components/features/SignOutButton';

export function AdminPendingApproval({ userName }: { userName: string }) {
  return (
    <main className="flex min-h-[70dvh] items-center justify-center bg-canvas px-5 py-10">
      <div className="mx-auto flex max-w-lg flex-col items-center rounded-3xl border border-line bg-surface p-10 text-center shadow-xs">
        <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
          <Clock className="h-7 w-7" />
        </span>
        <p className="text-[11px] font-bold tracking-wider text-amber-600 uppercase dark:text-amber-400">
          Menunggu Persetujuan
        </p>
        <h1 className="font-serif mt-1 text-2xl font-semibold text-fg">
          Akun Anda belum aktif untuk panel admin
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-fg-muted">
          Assalamu&apos;alaikum, <strong className="text-fg">{userName}</strong>. Akses panel
          kontributor dibuka setelah pengajuan Anda disetujui tim kurator. Jika belum mengirim
          pengajuan, silakan isi formulir pendaftaran kontributor.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/kontributor/daftar">
            <Button variant="primary" size="sm">
              Formulir Kontributor
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline" size="sm">
              Ke Beranda
            </Button>
          </Link>
          <SignOutButton />
        </div>
      </div>
    </main>
  );
}
