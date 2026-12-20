'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { createInitialSuperAdminAction } from '@/app/setup/actions';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/Display';

export function SetupClient() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createInitialSuperAdminAction({
        name,
        email,
        password,
        confirmPassword,
      });
      if (!res.ok) {
        setError(res.message);
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      router.push('/login?next=/admin/profile');
      router.refresh();
    });
  }

  return (
    <div className="w-full max-w-[460px] rounded-3xl border border-line bg-surface p-8 shadow-lg">
      <div className="mb-5 flex items-center gap-3">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <div>
          <p className="text-[10.5px] font-bold tracking-wider text-accent-gold uppercase">
            First-Run Bootstrap · Sekali Pakai
          </p>
          <h1 className="font-serif text-2xl font-semibold text-fg">Buat Super Admin Pertama</h1>
        </div>
      </div>

      <p className="mb-5 rounded-xl border border-line bg-surface-soft px-3.5 py-2.5 text-xs leading-relaxed text-fg-muted">
        Halaman ini otomatis <strong className="text-fg">terkunci permanen (HTTP 404)</strong>{' '}
        begitu akun Super Admin pertama selesai dibuat. Setelah masuk, segera aktifkan{' '}
        <strong className="text-fg">MFA/2FA TOTP</strong> di halaman Profil.
      </p>

      {error ? (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Nama Lengkap" htmlFor="setup-name" required>
          <input
            id="setup-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Dr. KH. Ahmad Fauzi"
            className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </FormField>

        <FormField label="Email Super Admin" htmlFor="setup-email" required>
          <input
            id="setup-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@nahdlatutturats.id"
            className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </FormField>

        <FormField
          label="Kata Sandi"
          htmlFor="setup-pass"
          required
          hint="Minimal 10 karakter dengan kombinasi huruf dan angka."
        >
          <div className="relative">
            <input
              id="setup-pass"
              type={showPass ? 'text' : 'password'}
              required
              minLength={10}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 10 karakter"
              className="h-10 w-full rounded-xl border border-line bg-surface-soft pr-10 pl-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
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

        <FormField label="Konfirmasi Kata Sandi" htmlFor="setup-confirm" required>
          <input
            id="setup-confirm"
            type={showPass ? 'text' : 'password'}
            required
            minLength={10}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Ulangi kata sandi"
            className="h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </FormField>

        <Button type="submit" variant="primary" size="lg" loading={isPending} className="w-full">
          Aktifkan Super Admin Pertama →
        </Button>
      </form>
    </div>
  );
}
