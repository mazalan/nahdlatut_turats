'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/Display';
import { authClient } from '@/lib/auth/client';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function LoginClient({
  nextPath = '/admin',
  showSetupHint = false,
  googleEnabled = false,
}: {
  nextPath?: string;
  showSetupHint?: boolean;
  googleEnabled?: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const readerNextPath = nextPath === '/admin' ? '/kitab' : nextPath;

  async function handleGoogleSignIn() {
    setError(null);
    setGoogleLoading(true);
    try {
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: readerNextPath,
      });
      if (result?.error) {
        const msg = result.error.message ?? 'Gagal memulai autentikasi Google.';
        setError(msg);
        toast.error(msg);
        setGoogleLoading(false);
      }
    } catch {
      const msg = 'Layanan Google OAuth sedang tidak tersedia.';
      setError(msg);
      toast.error(msg);
      setGoogleLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (password.length < 10) {
      setError('Kata sandi minimal 10 karakter.');
      return;
    }
    setLoading(true);
    try {
      const result = await authClient.signUp.email({
        name: fullName.trim(),
        email: email.trim(),
        password,
      });
      if (result.error) {
        const msg = result.error.message ?? 'Pendaftaran akun pembaca gagal.';
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success('Akun pembaca aktif! Bookmark, stabilo & rak unduhan siap dipakai.');
      router.push(readerNextPath);
      router.refresh();
    } catch {
      const msg = 'Gagal menghubungi server autentikasi.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleSignIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
      });

      if (result.error) {
        const status = result.error.status;
        const msg =
          status === 403
            ? `Akses ditolak (403): ${result.error.message ?? 'Origin tidak dipercaya. Pastikan BETTER_AUTH_URL / origin cocok dengan URL browser.'}`
            : (result.error.message ?? 'Email atau kata sandi tidak valid.');
        setError(msg);
        toast.error(msg);
        return;
      }

      const data = result.data as { twoFactorRedirect?: boolean } | null;
      if (data?.twoFactorRedirect) {
        setStep('otp');
        toast.info('Masukkan kode 6 digit dari aplikasi autentikator Anda.');
        return;
      }

      toast.success('Berhasil masuk ke workspace.');
      router.push(nextPath);
      router.refresh();
    } catch {
      const msg = 'Gagal menghubungi server autentikasi. Pastikan database aktif.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyTotp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(totpCode.trim())) {
      setError('Masukkan 6 digit angka kode TOTP.');
      return;
    }

    setLoading(true);
    try {
      const result = await authClient.twoFactor.verifyTotp({
        code: totpCode.trim(),
      });
      if (result.error) {
        const msg = result.error.message ?? 'Kode TOTP tidak valid.';
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success('Verifikasi 2FA berhasil.');
      router.push(nextPath);
      router.refresh();
    } catch {
      setError('Verifikasi 2FA gagal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[356px] rounded-2xl border border-line bg-surface p-4 shadow-md sm:max-w-[420px] sm:rounded-3xl sm:p-7 sm:shadow-lg">
      {error ? (
        <div className="mb-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[11.5px] font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {step === 'credentials' ? (
          <motion.div
            key="step-credentials"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <div className="mb-4 flex items-center gap-2.5 sm:mb-5 sm:gap-3">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand sm:h-10 sm:w-10 sm:rounded-xl">
                <KeyRound className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <div>
                <p className="text-[9.5px] font-bold tracking-wider text-accent-gold uppercase sm:text-[10.5px]">
                  {authTab === 'login' ? 'Autentikasi Akun' : 'Akun Pembaca Gratis'}
                </p>
                <h2 className="font-serif text-lg leading-tight font-semibold text-fg sm:text-2xl">
                  {authTab === 'login' ? 'Masuk ke Akun' : 'Daftar Pembaca'}
                </h2>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Mode autentikasi"
              className="mb-4 grid grid-cols-2 rounded-xl border border-line bg-surface-soft p-1 text-xs font-semibold"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'login'}
                onClick={() => {
                  setAuthTab('login');
                  setError(null);
                }}
                className={`cursor-pointer rounded-lg py-1.5 transition ${
                  authTab === 'login'
                    ? 'bg-surface text-fg shadow-xs'
                    : 'text-fg-muted hover:text-fg'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'register'}
                onClick={() => {
                  setAuthTab('register');
                  setError(null);
                }}
                className={`cursor-pointer rounded-lg py-1.5 transition ${
                  authTab === 'register'
                    ? 'bg-surface text-fg shadow-xs'
                    : 'text-fg-muted hover:text-fg'
                }`}
              >
                Daftar Pembaca
              </button>
            </div>

            {googleEnabled ? (
              <div className="mb-4 space-y-3">
                <button
                  type="button"
                  disabled={googleLoading || loading}
                  onClick={() => void handleGoogleSignIn()}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-line-strong bg-surface text-xs font-semibold text-fg shadow-2xs transition hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-60 sm:h-11 sm:text-sm"
                >
                  <GoogleIcon />
                  {googleLoading ? 'Menghubungkan Google…' : 'Lanjutkan dengan Google'}
                </button>
                <div className="flex items-center gap-2 text-[10.5px] font-medium text-fg-muted">
                  <span className="h-px flex-1 bg-line" />
                  <span>atau dengan email</span>
                  <span className="h-px flex-1 bg-line" />
                </div>
              </div>
            ) : null}

            <form
              onSubmit={(e) => void (authTab === 'login' ? handleSignIn(e) : handleSignUp(e))}
              className="space-y-3 sm:space-y-4"
            >
              {authTab === 'register' ? (
                <FormField label="Nama Lengkap" htmlFor="register-name" required>
                  <input
                    id="register-name"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Ahmad Fauzan"
                    className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-[15px] text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 sm:h-11 sm:px-3.5 sm:text-sm"
                  />
                </FormField>
              ) : null}

              <FormField label="Email" htmlFor="login-email" required>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@domain.com"
                  className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-[15px] text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 sm:h-11 sm:px-3.5 sm:text-sm"
                />
              </FormField>

              <FormField label="Kata Sandi" htmlFor="login-password" required>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={authTab === 'register' ? 10 : undefined}
                    autoComplete={authTab === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 10 karakter"
                    className="h-10 w-full rounded-xl border border-line bg-surface-soft pr-10 pl-3 text-[15px] text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 sm:h-11 sm:pr-11 sm:pl-3.5 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Sembunyikan sandi' : 'Lihat sandi'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-fg-muted hover:text-fg"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </FormField>

              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                {authTab === 'login' ? 'Masuk Aman →' : 'Buat Akun Pembaca →'}
              </Button>
            </form>

            {authTab === 'register' ? (
              <p className="mt-2.5 text-center text-[11px] leading-relaxed text-fg-muted">
                Membuka Bookmark, Stabilo 4 Warna, Favorit, &amp; Rak Unduhan Offline tanpa akses
                panel admin.
              </p>
            ) : null}

            {showSetupHint ? (
              <div className="mt-4 rounded-xl border border-line-strong/60 bg-accent-gold-soft px-3.5 py-2.5 text-xs text-fg">
                Belum ada akun terdaftar?{' '}
                <Link href="/setup" className="font-bold text-brand underline">
                  Buat Super Admin Pertama →
                </Link>
              </div>
            ) : null}

            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-2.5 text-center text-[11.5px] text-fg-muted">
                Belum memiliki akun kontributor?
              </p>
              <Link
                href="/kontributor/daftar"
                className="inline-flex h-10 w-full items-center justify-center rounded-full border border-brand/35 bg-brand-soft/60 text-xs font-semibold text-brand transition hover:border-brand hover:bg-brand-soft"
              >
                Daftar Sebagai Kontributor →
              </Link>
              <div className="mt-3 text-center">
                <Link href="/" className="text-[11.5px] text-fg-muted hover:text-fg">
                  ← Kembali ke Beranda
                </Link>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="step-otp"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
          >
            <div className="mb-4 flex items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[10.5px] font-bold tracking-wider text-accent-gold uppercase">
                  Verifikasi 2 Langkah (TOTP)
                </p>
                <h2 className="font-serif text-2xl font-semibold text-fg">
                  Masukkan Kode 6 Digit
                </h2>
              </div>
            </div>
            <p className="mb-4 text-xs text-fg-muted">
              Buka aplikasi autentikator Anda untuk menyelesaikan login aman.
            </p>
            <form onSubmit={(e) => void handleVerifyTotp(e)} className="space-y-4">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                aria-label="Kode TOTP 6 digit"
                className="h-12 w-full rounded-xl border border-line-strong bg-surface-soft text-center font-mono text-2xl font-bold tracking-[0.5em] text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                Verifikasi &amp; Masuk Dashboard →
              </Button>
            </form>
            <button
              type="button"
              onClick={() => {
                setStep('credentials');
                setTotpCode('');
                setError(null);
              }}
              className="mt-3 w-full text-xs font-semibold text-fg-muted hover:text-brand"
            >
              ← Kembali ke Login
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
