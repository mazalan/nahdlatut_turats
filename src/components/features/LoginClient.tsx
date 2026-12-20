'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authClient } from '@/lib/auth/client';

export function LoginClient() {
  const router = useRouter();
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
        setError(result.error.message ?? 'Email atau kata sandi tidak valid.');
        return;
      }

      const data = result.data as { twoFactorRedirect?: boolean } | null;
      if (data?.twoFactorRedirect) {
        setStep('otp');
        return;
      }

      router.push('/admin');
      router.refresh();
    } catch {
      setError('Gagal menghubungi server autentikasi. Pastikan database aktif.');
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
        setError(result.error.message ?? 'Kode TOTP tidak valid.');
        return;
      }
      router.push('/admin');
      router.refresh();
    } catch {
      setError('Verifikasi 2FA gagal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[430px] rounded-2xl border border-gold-400 bg-parchment-50 p-8 shadow-lg">
      {error ? (
        <div className="mb-4 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
          {error}
        </div>
      ) : null}

      {step === 'credentials' ? (
        <>
          <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
            Autentikasi Akun · Better Auth
          </p>
          <h2 className="font-serif mt-1 mb-5 text-2xl font-semibold text-emerald-950">
            Masuk ke Workspace
          </h2>
          <form onSubmit={(e) => void handleSignIn(e)} className="space-y-4">
            <label className="block text-xs font-bold text-ink-700">
              Email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@nahdlatutturats.id"
                className="mt-1 h-10 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-ink-700">
              Kata Sandi
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 10 karakter"
                className="mt-1 h-10 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs font-normal"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-full bg-emerald-900 text-xs font-bold text-parchment-50 transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {loading ? 'Memverifikasi...' : 'Masuk Aman →'}
            </button>
          </form>
          <div className="mt-5 flex justify-between text-xs">
            <Link href="/kontributor/daftar" className="font-semibold text-emerald-900">
              Daftar Kontributor
            </Link>
            <Link href="/" className="text-ink-500">
              ← Beranda
            </Link>
          </div>
        </>
      ) : (
        <>
          <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
            Verifikasi 2 Langkah (TOTP)
          </p>
          <h2 className="font-serif mt-1 mb-2 text-2xl font-semibold text-emerald-950">
            Masukkan Kode 6 Digit
          </h2>
          <p className="mb-4 text-xs text-ink-500">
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
              className="h-12 w-full rounded-xl border border-gold-400 bg-white text-center font-mono text-2xl font-bold tracking-[0.5em]"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 w-full items-center justify-center rounded-full bg-emerald-900 text-xs font-bold text-parchment-50 transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {loading ? 'Memeriksa Kode...' : 'Verifikasi & Masuk Dashboard →'}
            </button>
          </form>
          <button
            type="button"
            onClick={() => {
              setStep('credentials');
              setTotpCode('');
              setError(null);
            }}
            className="mt-3 w-full text-xs font-semibold text-ink-500 hover:text-emerald-900"
          >
            ← Kembali ke Login
          </button>
        </>
      )}
    </div>
  );
}
