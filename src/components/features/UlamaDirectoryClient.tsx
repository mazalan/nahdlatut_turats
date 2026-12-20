'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { filterUlamaProfiles, type UlamaProfile } from '@/lib/data/seed-content';

export function UlamaDirectoryClient({ profiles }: { profiles: readonly UlamaProfile[] }) {
  const [province, setProvince] = useState('');
  const [regency, setRegency] = useState('');
  const [district, setDistrict] = useState('');
  const [field, setField] = useState('');
  const [query, setQuery] = useState('');

  const provinces = useMemo(
    () => Array.from(new Set(profiles.map((u) => u.province))).sort(),
    [profiles],
  );
  const regencies = useMemo(
    () =>
      Array.from(
        new Set(
          profiles
            .filter((u) => !province || u.province === province)
            .map((u) => u.regency),
        ),
      ).sort(),
    [profiles, province],
  );
  const districts = useMemo(
    () =>
      Array.from(
        new Set(
          profiles
            .filter(
              (u) =>
                (!province || u.province === province) &&
                (!regency || u.regency === regency),
            )
            .map((u) => u.district),
        ),
      ).sort(),
    [profiles, province, regency],
  );
  const fields = useMemo(
    () => Array.from(new Set(profiles.flatMap((u) => u.fields))).sort(),
    [profiles],
  );

  const filtered = useMemo(
    () =>
      filterUlamaProfiles(profiles, {
        province: province || undefined,
        regency: regency || undefined,
        district: district || undefined,
        field: field || undefined,
        query: query || undefined,
      }),
    [profiles, province, regency, district, field, query],
  );

  function resetFilters() {
    setProvince('');
    setRegency('');
    setDistrict('');
    setField('');
    setQuery('');
  }

  return (
    <div>
      <section className="relative z-10 -mt-7 rounded-2xl border border-gold-400/70 bg-surface p-5 shadow-md">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold tracking-wider text-accent-gold uppercase">
            Filter Alamat Bertingkat (Provinsi → Kabupaten/Kota → Kecamatan)
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="cursor-pointer text-xs font-semibold text-brand hover:underline"
          >
            Reset Filter
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={province}
            aria-label="Filter Provinsi"
            onChange={(e) => {
              setProvince(e.target.value);
              setRegency('');
              setDistrict('');
            }}
            className="h-10 rounded-lg border border-line bg-surface-soft px-3 text-xs font-medium text-fg outline-none focus:border-brand"
          >
            <option value="">Semua Provinsi</option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={regency}
            aria-label="Filter Kabupaten/Kota"
            onChange={(e) => {
              setRegency(e.target.value);
              setDistrict('');
            }}
            className="h-10 rounded-lg border border-line bg-surface-soft px-3 text-xs font-medium text-fg outline-none focus:border-brand"
          >
            <option value="">Semua Kab/Kota</option>
            {regencies.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            value={district}
            aria-label="Filter Kecamatan"
            onChange={(e) => setDistrict(e.target.value)}
            className="h-10 rounded-lg border border-line bg-surface-soft px-3 text-xs font-medium text-fg outline-none focus:border-brand"
          >
            <option value="">Semua Kecamatan</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={field}
            aria-label="Filter Bidang Keilmuan"
            onChange={(e) => setField(e.target.value)}
            className="h-10 rounded-lg border border-line bg-surface-soft px-3 text-xs font-medium text-fg outline-none focus:border-brand"
          >
            <option value="">Semua Bidang</option>
            {fields.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama ulama / pesantren..."
            className="h-10 rounded-lg border border-line bg-surface-soft px-3 text-xs text-fg outline-none focus:border-brand"
          />
        </div>
      </section>

      <div className="mt-7 grid gap-5 md:grid-cols-2">
        {filtered.map((u) => (
          <Link
            key={u.slug}
            href={`/ulama/${u.slug}`}
            className="flex items-start gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:border-gold-400 hover:shadow-md"
          >
            <Image
              src={u.portrait}
              alt={u.fullName}
              width={160}
              height={180}
              className="h-[88px] w-[76px] shrink-0 rounded-xl border border-gold-400 object-cover object-top"
            />
            <div className="min-w-0">
              <h2 className="font-serif text-xl leading-snug font-semibold text-fg">
                {u.fullName}
              </h2>
              <p className="mt-0.5 text-xs font-bold text-accent-gold">{u.yearsLabel}</p>
              <p className="mt-1 text-xs text-fg-muted">
                {u.district}, {u.regency}, {u.province} · {u.pesantren}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {u.fields.map((f) => (
                  <span
                    key={f}
                    className="rounded-full bg-accent-gold-soft px-2.5 py-0.5 text-[10.5px] font-bold text-accent-gold"
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </Link>
        ))}

        {filtered.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-line bg-surface p-8 text-center text-sm text-fg-muted">
            Tidak ada ulama yang cocok dengan filter wilayah tersebut.
          </div>
        ) : null}
      </div>
    </div>
  );
}
