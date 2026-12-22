import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getAdminContextOrNull } from '@/lib/dal/rbac';

export async function AdminAccessDenied({
  menuLabel,
  roleName,
}: {
  menuLabel: string;
  roleName: string;
}) {
  // Rendered only on the denied path, so the extra lookup does not affect normal pages.
  const ctx = await getAdminContextOrNull();
  const mfaRequired = ctx?.mfa.state === 'required';

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-3xl border border-line bg-surface p-10 text-center shadow-xs">
      <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
        <ShieldAlert className="h-7 w-7" />
      </span>
      <p className="text-[11px] font-bold tracking-wider text-rose-600 uppercase dark:text-rose-400">
        HTTP 403 · Akses Terbatas
      </p>
      <h1 className="font-serif mt-1 text-2xl font-semibold text-fg">
        {mfaRequired ? 'Aktifkan MFA/2FA Terlebih Dahulu' : 'Izin Menu Tidak Mencukupi'}
      </h1>
      {mfaRequired ? (
        <p className="mt-2 text-xs leading-relaxed text-fg-muted">
          Peran <strong className="text-fg">{roleName}</strong> wajib memakai autentikasi dua
          langkah (TOTP). Aktifkan di halaman Profil &amp; Keamanan untuk membuka modul{' '}
          <strong className="text-fg">{menuLabel}</strong>.
        </p>
      ) : (
        <p className="mt-2 text-xs leading-relaxed text-fg-muted">
          Peran aktif Anda (<strong className="text-fg">{roleName}</strong>) tidak memiliki izin{' '}
          <code>view</code> untuk membuka modul <strong className="text-fg">{menuLabel}</strong>.
          Hubungi Super Admin jika memerlukan akses tambahan.
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/admin">
          <Button variant="primary" size="sm">
            Kembali ke Dashboard
          </Button>
        </Link>
        <Link href="/admin/profile">
          <Button variant="outline" size="sm">
            Profil &amp; Keamanan Akun
          </Button>
        </Link>
      </div>
    </div>
  );
}
