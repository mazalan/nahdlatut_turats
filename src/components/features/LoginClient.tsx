'use client';

import Link from 'next/link';
import { useState } from 'react';

export function LoginClient() {
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [email, setEmail] = useState('fauzi@nahdlatutturats.id');
  const [password, setPassword] = useState('••••••••••••');

  return (
    <div className="w-full max-w-[430px] rounded-2xl border border-gold-400 bg-parchment-50 p-8 shadow-lg">
      {step === 'credentials' ? (
        <>
          <p className="text-[11px] font-bold tracking-wider text-gold-600 uppercase">
            Autentikasi Akun
          </p>
          <h2 className="font-serif mt-1 mb-5 text-2xl font-semibold text-emerald-950">
            Masuk ke Workspace
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setStep('otp');
            }}
            className="space-y-4"
          >
            <label className="block text-xs font-bold text-ink-700">
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-ink-700">
              Kata Sandi
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs font-normal"
              />
            </label>
            <button
              type="submit"
              className="h-11 w-full rounded-full bg-emerald-900 text-xs font-bold text-parchment-50 transition hover:bg-emerald-800"
            >
              Lanjut ke Verifikasi 2FA →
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
          <div className="mb-5 grid grid-cols-6 gap-2">
            {['4', '8', '2', '1', '9', '6'].map((d, idx) => (
              <input
                key={idx}
                maxLength={1}
                defaultValue={d}
                aria-label={`Digit ${idx + 1}`}
                className="h-12 rounded-lg border border-parchment-300 bg-white text-center text-lg font-bold"
              />
            ))}
          </div>
          <Link
            href="/admin"
            className="inline-flex h-11 w-full items-center justify-center rounded-full bg-emerald-900 text-xs font-bold text-parchment-50 transition hover:bg-emerald-800"
          >
            Verifikasi &amp; Masuk Dashboard →
          </Link>
          <button
            type="button"
            onClick={() => setStep('credentials')}
            className="mt-3 w-full text-xs font-semibold text-ink-500 hover:text-emerald-900"
          >
            ← Kembali ke Login
          </button>
        </>
      )}
    </div>
  );
}
