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

  function toggleValue(list: string[], setter: (next: string[]) => void, value: string) {
    setter(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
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
      <div className="rounded-2xl border border-gold-400 bg-parchment-50 p-8 text-center shadow-sm">
        <span className="inline-block rounded-full bg-emerald-soft px-3 py-1 text-xs font-bold text-[#0e5138]">
          ✓ Tervalidasi &amp; Siap Kurasi
        </span>
        <h2 className="font-serif mt-3 text-2xl font-semibold text-emerald-950">
          Pendaftaran Kontributor Diterima
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-ink-500">
          Tim kurasi akan meninjau profil Anda dalam 3–5 hari kerja. Anda dapat meninjau pratinjau
          ruang kerja kontributor sekarang.
        </p>
        <Link
          href="/kontributor/workspace"
          className="mt-5 inline-flex h-10 items-center rounded-full bg-emerald-900 px-5 text-xs font-semibold text-parchment-50"
        >
          Buka Workspace Kontributor →
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-gold-400 bg-parchment-50 p-6 shadow-sm sm:p-8"
    >
      <div className="grid grid-cols-2 gap-2 text-center text-[11px] sm:grid-cols-4">
        <div className="rounded-lg bg-emerald-soft px-2 py-2 font-bold text-[#0e5138]">
          ✓ 1. Identitas
        </div>
        <div className="rounded-lg bg-gold-soft px-2 py-2 font-bold text-[#8a5a10]">
          2. Kepakaran
        </div>
        <div className="rounded-lg bg-parchment-100 px-2 py-2 text-ink-500">3. Portofolio</div>
        <div className="rounded-lg bg-parchment-100 px-2 py-2 text-ink-500">4. Verifikasi</div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-xs font-bold text-ink-700">
          Nama Lengkap
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ust. Muhammad Hamdan"
            className="mt-1 h-10 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs font-normal"
          />
        </label>
        <label className="block text-xs font-bold text-ink-700">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@pesantren.id"
            className="mt-1 h-10 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs font-normal"
          />
        </label>
      </div>

      <label className="block text-xs font-bold text-ink-700">
        Afiliasi / Pesantren / Lembaga
        <input
          type="text"
          value={affiliation}
          onChange={(e) => setAffiliation(e.target.value)}
          placeholder="Contoh: PP. Tebuireng / UIN"
          className="mt-1 h-10 w-full rounded-lg border border-parchment-300 bg-white px-3 text-xs font-normal"
        />
      </label>

      <div className="space-y-2 text-xs">
        <p className="font-bold text-ink-700">Bidang Kontribusi</p>
        <div className="flex flex-wrap gap-2">
          {['Filologi', 'Transkriptor Pegon', 'Kurator Manuskrip', 'Penulis Biografi'].map(
            (item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleValue(expertise, setExpertise, item)}
                className={`rounded-full border px-3 py-1 font-medium ${
                  expertise.includes(item)
                    ? 'border-emerald-900 bg-emerald-900 text-parchment-50'
                    : 'border-parchment-300 bg-white text-ink-700'
                }`}
              >
                {item}
              </button>
            ),
          )}
        </div>
      </div>

      <div className="space-y-2 text-xs">
        <p className="font-bold text-ink-700">Aksara yang Dikuasai</p>
        <div className="flex flex-wrap gap-2">
          {['Pegon Jawa', 'Arab Gundul', 'Melayu Jawi'].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => toggleValue(scripts, setScripts, item)}
              className={`rounded-full border px-3 py-1 font-medium ${
                scripts.includes(item)
                  ? 'border-emerald-900 bg-emerald-900 text-parchment-50'
                  : 'border-parchment-300 bg-white text-ink-700'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <label className="block text-xs font-bold text-ink-700">
        Motivasi &amp; Minat Kajian (min. 20 karakter)
        <textarea
          value={motivation}
          onChange={(e) => setMotivation(e.target.value)}
          placeholder="Ceritakan singkat pengalaman kajian atau koleksi naskah yang sedang diteliti..."
          className="mt-1 h-24 w-full rounded-lg border border-parchment-300 bg-white p-3 text-xs font-normal"
        />
      </label>

      <div className="rounded-xl border border-dashed border-gold-400 bg-parchment-100 p-4 text-xs text-ink-700">
        <strong>Unggah Sampel Naskah:</strong> PDF/JPG/PNG/WebP maks 10MB — di produksi divalidasi
        MIME + <em>magic bytes</em> &amp; diunggah via presigned URL ke <strong>Cloudflare R2</strong>.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/kontributor/workspace"
          className="inline-flex h-10 items-center rounded-full border border-parchment-300 px-4 text-xs font-semibold text-emerald-900"
        >
          Lihat Workspace
        </Link>
        <button
          type="submit"
          className="inline-flex h-10 items-center rounded-full bg-emerald-900 px-6 text-xs font-bold text-parchment-50 hover:bg-emerald-800"
        >
          Kirim Pendaftaran →
        </button>
      </div>
    </form>
  );
}
