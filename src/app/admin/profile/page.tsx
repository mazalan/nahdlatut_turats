import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ProfileSecurityClient } from '@/components/features/ProfileSecurityClient';
import { getOwnAuthorProfile } from '@/lib/dal/authors';
import { getAdminContextOrNull } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Profil & Keamanan Akun (MFA/2FA)',
  robots: { index: false, follow: false },
};

export default async function AdminProfilePage() {
  const ctx = await getAdminContextOrNull();
  if (!ctx) {
    redirect('/login?next=/admin/profile');
  }

  const authorProfile = await getOwnAuthorProfile(ctx.userId);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
          Profil &amp; Keamanan Akun
        </h1>
        <p className="mt-1 text-xs text-fg-muted">
          Kelola identitas tampilan, profil publik penulis (/penulis/username), kata sandi,
          aktivasi MFA/2FA TOTP (QR Code lokal), dan sesi perangkat aktif Anda.
        </p>
      </div>

      {ctx.mfa.state === 'required' ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
        >
          <strong>MFA/2FA wajib untuk peran {ctx.roleName}.</strong> Seluruh modul admin
          terkunci sampai Anda mengaktifkan autentikasi dua langkah (TOTP) di bawah ini.
        </div>
      ) : ctx.mfa.state === 'grace' ? (
        <div
          role="status"
          className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <strong>Aktifkan MFA/2FA sebelum {ctx.mfa.deadline.toLocaleDateString('id-ID')}.</strong>{' '}
          Setelah tanggal itu, modul admin untuk peran {ctx.roleName} akan terkunci sampai 2FA aktif.
        </div>
      ) : null}

      <ProfileSecurityClient
        user={{
          id: ctx.userId,
          name: ctx.name,
          email: ctx.email,
          roleName: ctx.roleName,
          roleLevel: ctx.roleLevel,
          twoFactorEnabled: ctx.twoFactorEnabled,
        }}
        authorProfile={authorProfile}
      />
    </div>
  );
}
