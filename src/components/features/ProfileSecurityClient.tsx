'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  ExternalLink,
  Feather,
  KeyRound,
  Laptop,
  LogOut,
  Save,
  ShieldCheck,
  ShieldOff,
  UserCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  updateOwnAuthorDossierAction,
  updateOwnProfileNameAction,
} from '@/app/admin/profile/actions';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/Display';
import { authClient } from '@/lib/auth/client';
import type { OwnAuthorProfileData } from '@/lib/dal/authors';
import { slugifyAuthorName } from '@/lib/editorial/toc';

interface ProfileSecurityClientProps {
  user: {
    id: string;
    name: string;
    email: string;
    roleName: string;
    roleLevel: number;
    twoFactorEnabled: boolean;
  };
  authorProfile?: OwnAuthorProfileData;
}

interface SessionItem {
  id: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt?: string | Date;
}

export function ProfileSecurityClient({ user, authorProfile }: ProfileSecurityClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Display name
  const [displayName, setDisplayName] = useState(user.name);

  // Public Author Dossier
  const [username, setUsername] = useState(
    authorProfile?.username || slugifyAuthorName(user.name),
  );
  const [titleRole, setTitleRole] = useState(authorProfile?.titleRole ?? '');
  const [institution, setInstitution] = useState(authorProfile?.institution ?? '');
  const [bio, setBio] = useState(authorProfile?.bio ?? '');
  const [avatarKey, setAvatarKey] = useState(authorProfile?.avatarKey ?? '');
  const [expertiseText, setExpertiseText] = useState(
    (authorProfile?.expertise ?? []).join(', '),
  );
  const [website, setWebsite] = useState(authorProfile?.socialLinks.website ?? '');
  const [scholar, setScholar] = useState(authorProfile?.socialLinks.scholar ?? '');
  const [orcid, setOrcid] = useState(authorProfile?.socialLinks.orcid ?? '');
  const [instagram, setInstagram] = useState(authorProfile?.socialLinks.instagram ?? '');
  const [twitter, setTwitter] = useState(authorProfile?.socialLinks.twitter ?? '');
  const [savingDossier, setSavingDossier] = useState(false);

  // Change password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  // 2FA TOTP Wizard
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(user.twoFactorEnabled);
  const [mfaPassword, setMfaPassword] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [totpUri, setTotpUri] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [otpCode, setOtpCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [disableDialogOpen, setDisableDialogOpen] = useState(false);

  // Sessions
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [revokeDialogOpen, setRevokeDialogOpen] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      const res = await authClient.listSessions();
      if (Array.isArray(res.data)) {
        setSessions(res.data as SessionItem[]);
      }
    } catch {
      // Ignore quietly if offline.
    }
  }, []);

  useEffect(() => {
    let active = true;
    void authClient
      .listSessions()
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setSessions(res.data as SessionItem[]);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  function handleSaveName(e: React.FormEvent): void {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateOwnProfileNameAction({ name: displayName });
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  async function handleChangePassword(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (newPassword.length < 10) {
      toast.error('Kata sandi baru minimal 10 karakter.');
      return;
    }
    setChangingPass(true);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (res.error) {
        toast.error(res.error.message ?? 'Gagal memperbarui kata sandi.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Kata sandi diperbarui & sesi perangkat lain dicabut.');
      void loadSessions();
    } finally {
      setChangingPass(false);
    }
  }

  async function handleStartEnable2FA(): Promise<void> {
    if (!mfaPassword) {
      toast.error('Masukkan kata sandi saat ini untuk memulai aktivasi 2FA.');
      return;
    }
    setMfaBusy(true);
    try {
      const res = await authClient.twoFactor.enable({ password: mfaPassword });
      if (res.error) {
        toast.error(res.error.message ?? 'Gagal mengaktifkan 2FA. Periksa kata sandi.');
        return;
      }
      const data = res.data as { totpURI?: string; backupCodes?: string[] } | null;
      if (data?.totpURI) {
        setTotpUri(data.totpURI);
        // Generate QR locally in browser — TOTP secret NEVER leaves to any external API!
        const dataUrl = await QRCode.toDataURL(data.totpURI, {
          width: 220,
          margin: 2,
          color: { dark: '#0c3b2e', light: '#ffffff' },
        });
        setQrDataUrl(dataUrl);
      }
      if (Array.isArray(data?.backupCodes)) {
        setBackupCodes(data.backupCodes);
      }
      setMfaPassword('');
      toast.info('Pindai QR Code di aplikasi autentikator, lalu masukkan kode 6 digit.');
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleVerifyEnable2FA(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!/^\d{6}$/.test(otpCode.trim())) {
      toast.error('Masukkan 6 digit angka kode TOTP.');
      return;
    }
    setMfaBusy(true);
    try {
      const res = await authClient.twoFactor.verifyTotp({ code: otpCode.trim() });
      if (res.error) {
        toast.error(res.error.message ?? 'Kode TOTP tidak cocok.');
        return;
      }
      setTwoFactorEnabled(true);
      setQrDataUrl(null);
      setTotpUri(null);
      setOtpCode('');
      toast.success('MFA/2FA TOTP berhasil diaktifkan! Simpan backup codes Anda.');
      router.refresh();
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleDisable2FA(): Promise<void> {
    if (!mfaPassword) {
      toast.error('Masukkan kata sandi saat ini untuk menonaktifkan 2FA.');
      return;
    }
    const res = await authClient.twoFactor.disable({ password: mfaPassword });
    if (res.error) {
      toast.error(res.error.message ?? 'Gagal menonaktifkan 2FA.');
      return;
    }
    setTwoFactorEnabled(false);
    setMfaPassword('');
    setBackupCodes([]);
    toast.success('MFA/2FA telah dinonaktifkan.');
    router.refresh();
  }

  function handleCopyBackupCodes(): void {
    void navigator.clipboard.writeText(backupCodes.join('\n'));
    setCopiedCodes(true);
    toast.success('Backup codes tersalin ke clipboard.');
    setTimeout(() => setCopiedCodes(false), 1800);
  }

  async function handleSaveDossier(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setSavingDossier(true);
    try {
      const expertise = expertiseText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await updateOwnAuthorDossierAction({
        username: slugifyAuthorName(username),
        titleRole,
        institution,
        bio,
        avatarKey,
        expertise,
        socialLinks: { website, scholar, orcid, instagram, twitter },
      });
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    } finally {
      setSavingDossier(false);
    }
  }

  return (
    <div className="grid max-w-5xl gap-5 lg:grid-cols-2">
      {/* Public Author Dossier Card */}
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-xs lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Feather className="h-5 w-5 text-accent-gold" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-fg">
                Profil Publik Penulis (Author Dossier)
              </h2>
              <p className="text-[11.5px] text-fg-muted">
                Tampil saat pembaca mengklik nama atau kartu penulis pada halaman artikel Wacana.
              </p>
            </div>
          </div>
          {username ? (
            <Link
              href={`/penulis/${slugifyAuthorName(username)}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface-soft px-3 py-1.5 text-xs font-semibold text-brand hover:border-gold-400"
            >
              Lihat /penulis/{slugifyAuthorName(username)}
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>

        <form onSubmit={handleSaveDossier} className="grid gap-4 md:grid-cols-2">
          <FormField label="Username URL (/penulis/...)" htmlFor="author-username" required>
            <input
              id="author-username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
              placeholder="mis: kh-zulfa-mustofa"
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 font-mono text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </FormField>

          <FormField label="Peran / Jabatan Keilmuan" htmlFor="author-role">
            <input
              id="author-role"
              type="text"
              value={titleRole}
              onChange={(e) => setTitleRole(e.target.value)}
              placeholder="Peneliti Filologi · Pentashih Turats"
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </FormField>

          <FormField label="Afiliasi / Pesantren / Lembaga" htmlFor="author-inst">
            <input
              id="author-inst"
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Lajnah Turats / Universitas / Pondok Pesantren"
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </FormField>

          <FormField label="Bidang Kepakaran (pisahkan koma)" htmlFor="author-exp">
            <input
              id="author-exp"
              type="text"
              value={expertiseText}
              onChange={(e) => setExpertiseText(e.target.value)}
              placeholder="Filologi Pegon, Fikih Syafi'i, Sanad Haramain"
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </FormField>

          <div className="md:col-span-2">
            <FormField label="Biografi Singkat Penulis" htmlFor="author-bio">
              <textarea
                id="author-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ceritakan latar belakang riset, tradisi keilmuan, dan karya utama Anda..."
                className="w-full rounded-xl border border-line bg-surface-soft p-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </FormField>
          </div>

          <FormField label="URL Foto Profil" htmlFor="author-avatar">
            <input
              id="author-avatar"
              type="text"
              value={avatarKey}
              onChange={(e) => setAvatarKey(e.target.value)}
              placeholder="/images/portrait-ulama-1.jpg atau URL R2"
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </FormField>

          <FormField label="Situs Web / Blog" htmlFor="author-web">
            <input
              id="author-web"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://..."
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </FormField>

          <FormField label="Google Scholar / ORCID" htmlFor="author-scholar">
            <div className="grid grid-cols-2 gap-2">
              <input
                id="author-scholar"
                type="url"
                value={scholar}
                onChange={(e) => setScholar(e.target.value)}
                placeholder="https://scholar.google.com/..."
                className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
              <input
                type="url"
                value={orcid}
                onChange={(e) => setOrcid(e.target.value)}
                placeholder="https://orcid.org/..."
                className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </div>
          </FormField>

          <FormField label="X / Instagram" htmlFor="author-social">
            <div className="grid grid-cols-2 gap-2">
              <input
                id="author-social"
                type="url"
                value={twitter}
                onChange={(e) => setTwitter(e.target.value)}
                placeholder="https://x.com/..."
                className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
              <input
                type="url"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="https://instagram.com/..."
                className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </div>
          </FormField>

          <div className="md:col-span-2">
            <Button type="submit" variant="primary" size="sm" loading={savingDossier}>
              <Save className="h-3.5 w-3.5" />
              Simpan Profil Publik Penulis
            </Button>
          </div>
        </form>
      </section>

      {/* Identity Card */}
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <UserCircle2 className="h-5 w-5 text-brand" />
            <h2 className="font-serif text-xl font-semibold text-fg">Identitas Akun</h2>
          </div>
          <Badge tone="gold">
            {user.roleName} · Lv. {user.roleLevel}
          </Badge>
        </div>

        <form onSubmit={handleSaveName} className="space-y-4">
          <FormField label="Email Login" htmlFor="prof-email">
            <input
              id="prof-email"
              type="email"
              value={user.email}
              disabled
              className="h-10 w-full cursor-not-allowed rounded-xl border border-line bg-surface-elevated px-3 text-xs text-fg-muted"
            />
          </FormField>

          <FormField label="Nama Tampilan" htmlFor="prof-name" required>
            <input
              id="prof-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </FormField>

          <Button type="submit" variant="primary" size="sm" loading={isPending}>
            <Save className="h-3.5 w-3.5" />
            Simpan Nama
          </Button>
        </form>
      </section>

      {/* Change Password Card */}
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2.5">
          <KeyRound className="h-5 w-5 text-accent-gold" />
          <h2 className="font-serif text-xl font-semibold text-fg">Ubah Kata Sandi</h2>
        </div>

        <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-4">
          <FormField label="Kata Sandi Saat Ini" htmlFor="prof-cur-pass" required>
            <input
              id="prof-cur-pass"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
            />
          </FormField>

          <FormField
            label="Kata Sandi Baru"
            htmlFor="prof-new-pass"
            required
            hint="Minimal 10 karakter. Perangkat lain otomatis dikeluarkan."
          >
            <input
              id="prof-new-pass"
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
            />
          </FormField>

          <Button type="submit" variant="gold" size="sm" loading={changingPass}>
            Perbarui Kata Sandi
          </Button>
        </form>
      </section>

      {/* 2FA TOTP Wizard Card */}
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-xs lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-brand" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-fg">
                Verifikasi 2 Langkah (MFA / TOTP)
              </h2>
              <p className="text-xs text-fg-muted">
                Wajib aktif untuk Super Admin guna membuka pengaturan API Key AI &amp; keamanan sensitif.
              </p>
            </div>
          </div>
          <Badge tone={twoFactorEnabled ? 'emerald' : 'amber'} dot>
            {twoFactorEnabled ? 'MFA Aktif' : 'Belum Aktif'}
          </Badge>
        </div>

        {!twoFactorEnabled && !qrDataUrl ? (
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface-soft p-4">
            <div className="min-w-[240px] flex-1">
              <FormField label="Konfirmasi Kata Sandi untuk Aktifkan 2FA" htmlFor="mfa-enable-pw">
                <input
                  id="mfa-enable-pw"
                  type="password"
                  value={mfaPassword}
                  onChange={(e) => setMfaPassword(e.target.value)}
                  placeholder="Masukkan kata sandi saat ini"
                  className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
                />
              </FormField>
            </div>
            <Button variant="primary" size="md" loading={mfaBusy} onClick={() => void handleStartEnable2FA()}>
              <ShieldCheck className="h-4 w-4" />
              Mulai Setup QR Code
            </Button>
          </div>
        ) : null}

        {qrDataUrl ? (
          <div className="grid gap-6 rounded-2xl border border-line-strong/60 bg-surface-soft p-5 md:grid-cols-[240px_1fr]">
            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-white p-4">
              {/* Local data URL generated by `qrcode` library (secret never sent externally) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt="QR Code TOTP MFA" width={200} height={200} />
              <p className="text-center text-[10.5px] text-ink-500">
                Pindai via Google Authenticator / Authy / 1Password
              </p>
            </div>

            <div className="space-y-4">
              {totpUri ? (
                <div className="text-xs">
                  <p className="font-semibold text-fg">URI Manual (opsional):</p>
                  <code className="mt-1 block break-all rounded-lg border border-line bg-surface px-3 py-2 font-mono text-[10.5px] text-fg-muted">
                    {totpUri}
                  </code>
                </div>
              ) : null}

              {backupCodes.length > 0 ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <strong>Simpan Backup Codes Ini (Sekali Lihat):</strong>
                    <Button variant="outline" size="sm" onClick={handleCopyBackupCodes}>
                      {copiedCodes ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedCodes ? 'Tersalin' : 'Salin Semua'}
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] sm:grid-cols-4">
                    {backupCodes.map((code) => (
                      <span key={code} className="rounded bg-white/80 px-2 py-1 text-center dark:bg-black/30">
                        {code}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              <form onSubmit={(e) => void handleVerifyEnable2FA(e)} className="flex flex-wrap items-end gap-3">
                <div className="w-44">
                  <FormField label="Kode 6 Digit dari Aplikasi" htmlFor="mfa-otp-verify">
                    <input
                      id="mfa-otp-verify"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="h-10 w-full rounded-xl border border-line-strong bg-surface text-center font-mono text-lg font-bold tracking-[0.35em] text-fg outline-none focus:border-brand"
                    />
                  </FormField>
                </div>
                <Button type="submit" variant="primary" size="md" loading={mfaBusy}>
                  Verifikasi &amp; Aktifkan
                </Button>
              </form>
            </div>
          </div>
        ) : null}

        {twoFactorEnabled && !qrDataUrl ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface-soft p-4">
              <div className="min-w-[240px] flex-1">
                <FormField
                  label="Kata Sandi (hanya jika ingin menonaktifkan 2FA)"
                  htmlFor="mfa-disable-pw"
                >
                  <input
                    id="mfa-disable-pw"
                    type="password"
                    value={mfaPassword}
                    onChange={(e) => setMfaPassword(e.target.value)}
                    placeholder="Masukkan kata sandi saat ini"
                    className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-xs text-fg outline-none focus:border-brand"
                  />
                </FormField>
              </div>
              <Button
                variant="danger"
                size="md"
                onClick={() => setDisableDialogOpen(true)}
                disabled={!mfaPassword}
              >
                <ShieldOff className="h-4 w-4" />
                Nonaktifkan 2FA
              </Button>
            </div>

            {backupCodes.length > 0 ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <strong>Backup Codes Akun Anda (Simpan di Tempat Aman):</strong>
                  <Button variant="outline" size="sm" onClick={handleCopyBackupCodes}>
                    {copiedCodes ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedCodes ? 'Tersalin' : 'Salin Semua'}
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] sm:grid-cols-4">
                  {backupCodes.map((code) => (
                    <span key={code} className="rounded bg-white/80 px-2 py-1 text-center dark:bg-black/30">
                      {code}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Active Sessions */}
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-xs lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Laptop className="h-5 w-5 text-brand" />
            <h2 className="font-serif text-xl font-semibold text-fg">
              Sesi Login Aktif ({sessions.length})
            </h2>
          </div>
          {sessions.length > 1 ? (
            <Button variant="outline" size="sm" onClick={() => setRevokeDialogOpen(true)}>
              <LogOut className="h-3.5 w-3.5" />
              Cabut Sesi Lain
            </Button>
          ) : null}
        </div>

        <div className="space-y-2 text-xs">
          {sessions.length === 0 ? (
            <p className="text-fg-muted">Sesi perangkat saat ini aktif.</p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-soft px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-fg">
                    {s.userAgent || 'Browser / Perangkat Tidak Dikenal'}
                  </p>
                  <p className="text-[11px] text-fg-muted">
                    IP: {s.ipAddress ?? '—'} ·{' '}
                    {s.createdAt ? new Date(s.createdAt).toLocaleString('id-ID') : 'Aktif'}
                  </p>
                </div>
                <Badge tone="emerald" dot>
                  Aktif
                </Badge>
              </div>
            ))
          )}
        </div>
      </section>

      <ConfirmDialog
        open={disableDialogOpen}
        onOpenChange={setDisableDialogOpen}
        tone="danger"
        title="Nonaktifkan MFA / 2FA?"
        description="Menonaktifkan verifikasi 2 langkah menurunkan tingkat keamanan akun dan memblokir perubahan pengaturan API Key AI bagi Super Admin."
        confirmLabel="Ya, Nonaktifkan"
        onConfirm={handleDisable2FA}
      />

      <ConfirmDialog
        open={revokeDialogOpen}
        onOpenChange={setRevokeDialogOpen}
        tone="warning"
        title="Cabut Semua Sesi Perangkat Lain?"
        description="Semua perangkat lain yang sedang login dengan akun Anda akan dikeluarkan. Sesi saat ini tetap aktif."
        confirmLabel="Cabut Sesi Lain"
        onConfirm={async () => {
          const res = await authClient.revokeOtherSessions();
          if (res.error) {
            toast.error(res.error.message ?? 'Gagal mencabut sesi lain.');
            return;
          }
          toast.success('Semua sesi perangkat lain telah dicabut.');
          void loadSessions();
        }}
      />
    </div>
  );
}
