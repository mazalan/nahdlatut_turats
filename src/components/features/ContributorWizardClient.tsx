'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, CheckCircle2, FileUp, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { contributorApplicationSchema } from '@/lib/validators';

export function ContributorWizardClient() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [motivation, setMotivation] = useState('');
  const [expertise, setExpertise] = useState<string[]>(['Filologi']);
  const [scripts, setScripts] = useState<string[]>(['Pegon Jawa']);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  function toggleValue(list: string[], setter: (next: string[]) => void, value: string): void {
    setter(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  function nextFromStep1(): void {
    if (fullName.trim().length < 3) {
      setError('Nama lengkap minimal 3 karakter.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    setError(null);
    setStep(2);
  }

  function nextFromStep2(): void {
    if (expertise.length === 0) {
      setError('Pilih minimal 1 bidang kontribusi.');
      return;
    }
    if (scripts.length === 0) {
      setError('Pilih minimal 1 aksara yang dikuasai.');
      return;
    }
    setError(null);
    setStep(3);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    const result = contributorApplicationSchema.safeParse({
      fullName,
      email,
      affiliation,
      expertise,
      scriptsReadable: scripts,
      motivation,
    });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'Periksa kembali isian formulir Anda.');
      return;
    }
    setError(null);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="rounded-3xl border border-gold-400/60 bg-surface p-8 text-center shadow-lg">
        <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
          Tervalidasi &amp; Siap Kurasi
        </p>
        <h2 className="font-serif mt-1.5 text-2xl font-semibold text-fg">
          Pendaftaran Kontributor Diterima
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-fg-muted sm:text-sm">
          Terima kasih, <strong>{fullName}</strong>. Tim kurasi kami akan meninjau profil Anda
          dalam 3–5 hari kerja dan mengirimkan informasi aktivasi ke <strong>{email}</strong>.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-full border border-line bg-surface-soft px-5 text-xs font-semibold text-fg transition hover:border-line-strong"
          >
            Kembali ke Login
          </Link>
          <Link
            href="/kontributor/workspace"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-semibold text-brand-fg transition hover:bg-brand-hover"
          >
            Lihat Workspace Kontributor
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const inputClass =
    'mt-1.5 h-11 w-full rounded-xl border border-line bg-surface-soft px-3.5 text-[15px] font-normal text-fg placeholder:text-fg-muted outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 sm:text-sm';

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-line bg-surface p-5 shadow-lg sm:p-8"
    >
      {/* Clean 3-step pill stepper */}
      <div className="mb-6 grid grid-cols-3 gap-2">
        {(
          [
            { id: 1, label: 'Identitas' },
            { id: 2, label: 'Keilmuan' },
            { id: 3, label: 'Portofolio' },
          ] as const
        ).map((item) => {
          const active = step === item.id;
          const done = step > item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id < step) {
                  setError(null);
                  setStep(item.id);
                }
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-[11.5px] font-semibold transition sm:text-xs ${
                active
                  ? 'border-brand bg-brand-soft text-brand shadow-xs'
                  : done
                    ? 'cursor-pointer border-emerald-700/25 bg-surface-soft text-emerald-700 dark:text-emerald-300'
                    : 'border-line bg-surface-soft/50 text-fg-muted'
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  active
                    ? 'bg-brand text-brand-fg'
                    : done
                      ? 'bg-emerald-700 text-white'
                      : 'bg-surface-elevated text-fg-muted'
                }`}
              >
                {done ? '✓' : item.id}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {step === 1 ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-fg-secondary">
              Nama Lengkap *
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ust. Muhammad Hamdan"
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-fg-secondary">
              Email Aktif *
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@pesantren.id"
                className={inputClass}
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-fg-secondary">
            Afiliasi / Pesantren / Lembaga
            <input
              type="text"
              value={affiliation}
              onChange={(e) => setAffiliation(e.target.value)}
              placeholder="Contoh: PP. Tebuireng / UIN Syarif Hidayatullah"
              className={inputClass}
            />
          </label>

          <div className="pt-2">
            <Button type="button" variant="primary" size="lg" onClick={nextFromStep1} className="w-full">
              Lanjut ke Bidang Keilmuan
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-fg-secondary">Bidang Kontribusi *</p>
            <div className="flex flex-wrap gap-2">
              {[
                'Filologi',
                'Transkriptor Pegon',
                'Kurator Manuskrip',
                'Penulis Biografi',
                'Penerjemah Arab–Indonesia',
                'Pentashih OCR Kitab',
              ].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleValue(expertise, setExpertise, item)}
                  className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                    expertise.includes(item)
                      ? 'border-brand bg-brand text-brand-fg shadow-xs'
                      : 'border-line bg-surface-soft text-fg-secondary hover:border-line-strong hover:text-fg'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-fg-secondary">Aksara yang Dikuasai *</p>
            <div className="flex flex-wrap gap-2">
              {['Pegon Jawa', 'Arab Gundul', 'Melayu Jawi', 'Sunda Pegon', 'Latin Kritis'].map(
                (item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleValue(scripts, setScripts, item)}
                    className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                      scripts.includes(item)
                        ? 'border-brand bg-brand text-brand-fg shadow-xs'
                        : 'border-line bg-surface-soft text-fg-secondary hover:border-line-strong hover:text-fg'
                    }`}
                  >
                    {item}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <Button type="button" variant="outline" size="lg" onClick={() => setStep(1)}>
              Kembali
            </Button>
            <Button type="button" variant="primary" size="lg" onClick={nextFromStep2} className="flex-1">
              Lanjut ke Portofolio
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4">
          <label className="block text-xs font-semibold text-fg-secondary">
            Motivasi &amp; Minat Kajian (min. 20 karakter) *
            <textarea
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              placeholder="Ceritakan singkat pengalaman kajian, naskah pesantren, atau kontribusi yang ingin Anda berikan..."
              className="mt-1.5 h-28 w-full rounded-xl border border-line bg-surface-soft p-3.5 text-[15px] font-normal text-fg placeholder:text-fg-muted outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 sm:text-sm"
            />
          </label>

          <div className="flex items-start gap-3 rounded-2xl border border-dashed border-gold-400/75 bg-surface-soft p-4 text-xs text-fg-secondary">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-gold-soft text-accent-gold">
              <FileUp className="h-4 w-4" />
            </span>
            <div>
              <strong className="text-fg">Sampel Naskah / Portofolio (Opsional)</strong>
              <p className="mt-0.5 leading-relaxed text-fg-muted">
                Setelah akun diaktifkan, Anda dapat mengunggah PDF/WebP maks 10MB melalui presigned
                storage tervalidasi MIME + <em>magic bytes</em>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <Button type="button" variant="outline" size="lg" onClick={() => setStep(2)}>
              Kembali
            </Button>
            <Button type="submit" variant="primary" size="lg" className="flex-1">
              <Sparkles className="h-4 w-4" />
              Kirim Pendaftaran
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-5 border-t border-line pt-4 text-center text-xs text-fg-muted">
        Sudah memiliki akun?{' '}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Masuk di sini
        </Link>
      </div>
    </form>
  );
}
