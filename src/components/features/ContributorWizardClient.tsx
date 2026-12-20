'use client';

import Link from 'next/link';
import { useState } from 'react';
import { contributorApplicationSchema } from '@/lib/validators';

export function ContributorWizardClient() {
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
      <div className="rounded-2xl border border-gold-400/70 bg-surface p-8 text-center shadow-sm">
        <span className="inline-block rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">
          ✓ Tervalidasi &amp; Siap Kurasi
        </span>
        <h2 className="font-serif mt-3 text-2xl font-semibold text-fg">
          Pendaftaran Kontributor Diterima
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-fg-muted">
          Tim kurasi akan meninjau profil Anda dalam 3–5 hari kerja. Anda dapat meninjau pratinjau
          ruang kerja kontributor sekarang.
        </p>
        <Link
          href="/kontributor/workspace"
          className="mt-5 inline-flex h-10 items-center rounded-full bg-brand px-5 text-xs font-semibold text-brand-fg hover:bg-brand-hover"
        >
          Buka Workspace Kontributor →
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-gold-400/70 bg-surface p-5 shadow-sm sm:p-8"
    >
      <div className="grid grid-cols-2 gap-2 text-center text-[11px] sm:grid-cols-4">
        <div className="rounded-lg bg-brand-soft px-2 py-2 font-bold text-brand">
          ✓ 1. Identitas
        </div>
        <div className="rounded-lg bg-accent-gold-soft px-2 py-2 font-bold text-accent-gold">
          2. Kepakaran
        </div>
        <div className="rounded-lg bg-surface-elevated px-2 py-2 text-fg-muted">3. Portofolio</div>
        <div className="rounded-lg bg-surface-elevated px-2 py-2 text-fg-muted">4. Verifikasi</div>
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-xs font-bold text-fg-secondary">
          Nama Lengkap
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ust. Muhammad Hamdan"
            className="mt-1 h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs font-normal text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </label>
        <label className="block text-xs font-bold text-fg-secondary">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@pesantren.id"
            className="mt-1 h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs font-normal text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </label>
      </div>

      <label className="block text-xs font-bold text-fg-secondary">
        Afiliasi / Pesantren / Lembaga
        <input
          type="text"
          value={affiliation}
          onChange={(e) => setAffiliation(e.target.value)}
          placeholder="Contoh: PP. Tebuireng / UIN"
          className="mt-1 h-10 w-full rounded-xl border border-line bg-surface-soft px-3 text-xs font-normal text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
        />
      </label>

      <div className="space-y-2 text-xs">
        <p className="font-bold text-fg-secondary">Bidang Kontribusi</p>
        <div className="flex flex-wrap gap-2">
          {['Filologi', 'Transkriptor Pegon', 'Kurator Manuskrip', 'Penulis Biografi'].map(
            (item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleValue(expertise, setExpertise, item)}
                className={`cursor-pointer rounded-full border px-3.5 py-1.5 font-medium transition ${
                  expertise.includes(item)
                    ? 'border-brand bg-brand text-brand-fg'
                    : 'border-line bg-surface-soft text-fg-secondary hover:border-line-strong'
                }`}
              >
                {item}
              </button>
            ),
          )}
        </div>
      </div>

      <div className="space-y-2 text-xs">
        <p className="font-bold text-fg-secondary">Aksara yang Dikuasai</p>
        <div className="flex flex-wrap gap-2">
          {['Pegon Jawa', 'Arab Gundul', 'Melayu Jawi'].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => toggleValue(scripts, setScripts, item)}
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 font-medium transition ${
                scripts.includes(item)
                  ? 'border-brand bg-brand text-brand-fg'
                  : 'border-line bg-surface-soft text-fg-secondary hover:border-line-strong'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <label className="block text-xs font-bold text-fg-secondary">
        Motivasi &amp; Minat Kajian (min. 20 karakter)
        <textarea
          value={motivation}
          onChange={(e) => setMotivation(e.target.value)}
          placeholder="Ceritakan singkat pengalaman kajian atau koleksi naskah yang sedang diteliti..."
          className="mt-1 h-24 w-full rounded-xl border border-line bg-surface-soft p-3 text-xs font-normal text-fg placeholder:text-fg-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
        />
      </label>

      <div className="rounded-xl border border-dashed border-gold-400/70 bg-surface-soft p-4 text-xs text-fg-secondary">
        <strong className="text-fg">Unggah Sampel Naskah:</strong> PDF/JPG/PNG/WebP maks 10MB — di
        produksi divalidasi MIME + <em>magic bytes</em> &amp; diunggah via presigned URL ke{' '}
        <strong>Cloudflare R2</strong>.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/kontributor/workspace"
          className="inline-flex h-10 items-center rounded-full border border-line px-4 text-xs font-semibold text-fg transition hover:border-accent-gold"
        >
          Lihat Workspace
        </Link>
        <button
          type="submit"
          className="inline-flex h-10 cursor-pointer items-center rounded-full bg-brand px-6 text-xs font-bold text-brand-fg transition hover:bg-brand-hover"
        >
          Kirim Pendaftaran →
        </button>
      </div>
    </form>
  );
}
