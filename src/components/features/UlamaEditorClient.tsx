'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, BookPlus, GitBranch, Plus, Save, Trash2 } from 'lucide-react';
import {
  addSanadRelationAction,
  deleteSanadRelationAction,
  deleteUlamaAction,
  deleteUlamaWorkAction,
  saveUlamaAction,
  saveUlamaWorkAction,
} from '@/app/admin/ulama/actions';
import type { AdminUlamaDetail } from '@/lib/dal/ulama';
import type { RegionOption } from '@/lib/dal/regions';
import { slugifyTitle } from '@/lib/validators/cms';
import { TiptapEditor, type TiptapEditorValue } from './editor/TiptapEditor';

interface UlamaEditorClientProps {
  initialUlama?: AdminUlamaDetail | null;
  ulamaOptions: { id: string; fullName: string }[];
}

async function fetchLocalRegions(
  level: 'provinces' | 'regencies' | 'districts' | 'villages',
  parentId?: string,
): Promise<RegionOption[]> {
  const qs = new URLSearchParams({ level });
  if (parentId) qs.set('parentId', parentId);
  const res = await fetch(`/api/regions?${qs.toString()}`);
  if (!res.ok) return [];
  const json = (await res.json()) as { data?: RegionOption[] };
  return Array.isArray(json.data) ? json.data : [];
}

export function UlamaEditorClient({ initialUlama, ulamaOptions }: UlamaEditorClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const [fullName, setFullName] = useState(initialUlama?.fullName ?? '');
  const [slug, setSlug] = useState(initialUlama?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initialUlama));
  const [arabicName, setArabicName] = useState(initialUlama?.arabicName ?? '');
  const [epithet, setEpithet] = useState(initialUlama?.epithet ?? '');
  const [birthYear, setBirthYear] = useState(initialUlama?.birthYear ? String(initialUlama.birthYear) : '');
  const [deathYear, setDeathYear] = useState(initialUlama?.deathYear ? String(initialUlama.deathYear) : '');
  const [hijriSpan, setHijriSpan] = useState(initialUlama?.hijriSpan ?? '');
  const [pesantrenName, setPesantrenName] = useState(initialUlama?.pesantrenName ?? '');
  const [fieldsInput, setFieldsInput] = useState(initialUlama?.primaryFields.join(', ') ?? '');
  const [portraitKey, setPortraitKey] = useState(initialUlama?.portraitKey ?? '');
  const [isFeatured, setIsFeatured] = useState(initialUlama?.isFeatured ?? false);
  const [bio, setBio] = useState<TiptapEditorValue>({
    html: initialUlama?.bioHtml ?? '<p></p>',
    json: {},
  });

  // Cascading local PostgreSQL region selectors (ZERO live call to wilayah.id)
  const [provinceId, setProvinceId] = useState(initialUlama?.provinceId ?? '');
  const [regencyId, setRegencyId] = useState(initialUlama?.regencyId ?? '');
  const [districtId, setDistrictId] = useState(initialUlama?.districtId ?? '');
  const [villageId, setVillageId] = useState(initialUlama?.villageId ?? '');
  const [provinces, setProvinces] = useState<RegionOption[]>([]);
  const [regencies, setRegencies] = useState<RegionOption[]>([]);
  const [districts, setDistricts] = useState<RegionOption[]>([]);
  const [villages, setVillages] = useState<RegionOption[]>([]);

  // Work form state
  const [workTitleLatin, setWorkTitleLatin] = useState('');
  const [workTitleAr, setWorkTitleAr] = useState('');
  const [workField, setWorkField] = useState('Fikih');
  const [workType, setWorkType] = useState<'kitab_cetak' | 'manuskrip' | 'risalah' | 'terjemah'>(
    'kitab_cetak',
  );
  const [workYear, setWorkYear] = useState('');

  // Sanad form state
  const [sanadDirection, setSanadDirection] = useState<'student_of' | 'teacher_of'>('student_of');
  const [peerUlamaId, setPeerUlamaId] = useState('');
  const [sanadField, setSanadField] = useState('Hadis & Fikih');

  useEffect(() => {
    void fetchLocalRegions('provinces').then(setProvinces);
  }, []);

  useEffect(() => {
    if (!provinceId) return;
    let active = true;
    void fetchLocalRegions('regencies', provinceId).then((rows) => {
      if (active) setRegencies(rows);
    });
    return () => {
      active = false;
    };
  }, [provinceId]);

  useEffect(() => {
    if (!regencyId) return;
    let active = true;
    void fetchLocalRegions('districts', regencyId).then((rows) => {
      if (active) setDistricts(rows);
    });
    return () => {
      active = false;
    };
  }, [regencyId]);

  useEffect(() => {
    if (!districtId) return;
    let active = true;
    void fetchLocalRegions('villages', districtId).then((rows) => {
      if (active) setVillages(rows);
    });
    return () => {
      active = false;
    };
  }, [districtId]);

  function handleSave(): void {
    setFeedback(null);
    const primaryFields = fieldsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      const res = await saveUlamaAction({
        id: initialUlama?.id,
        fullName,
        slug,
        arabicName: arabicName.trim() || null,
        epithet: epithet.trim() || null,
        birthYear: birthYear ? Number(birthYear) : null,
        deathYear: deathYear ? Number(deathYear) : null,
        hijriSpan: hijriSpan.trim() || null,
        pesantrenName: pesantrenName.trim() || null,
        provinceId: provinceId || null,
        regencyId: regencyId || null,
        districtId: districtId || null,
        villageId: villageId || null,
        primaryFields,
        bioHtml: bio.html,
        portraitKey: portraitKey.trim() || null,
        isFeatured,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        if (!initialUlama && res.id) {
          router.push(`/admin/ulama/${res.id}`);
        } else {
          router.refresh();
        }
      }
    });
  }

  function handleDeleteUlama(): void {
    if (!initialUlama) return;
    startTransition(async () => {
      const res = await deleteUlamaAction(initialUlama.id);
      if (res.ok) router.push('/admin/ulama');
      else setFeedback({ ok: false, message: res.message });
    });
  }

  function handleAddWork(): void {
    if (!initialUlama) return;
    startTransition(async () => {
      const res = await saveUlamaWorkAction({
        ulamaId: initialUlama.id,
        titleLatin: workTitleLatin,
        titleAr: workTitleAr.trim() || null,
        field: workField,
        workType,
        yearWritten: workYear.trim() || null,
        summary: '',
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setWorkTitleLatin('');
        setWorkTitleAr('');
        setWorkYear('');
        router.refresh();
      }
    });
  }

  function handleAddSanad(): void {
    if (!initialUlama || !peerUlamaId) return;
    startTransition(async () => {
      const res = await addSanadRelationAction({
        teacherUlamaId: sanadDirection === 'student_of' ? peerUlamaId : initialUlama.id,
        studentUlamaId: sanadDirection === 'student_of' ? initialUlama.id : peerUlamaId,
        sanadField,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setPeerUlamaId('');
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/ulama"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-parchment-300 bg-white text-ink-700 hover:bg-parchment-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-serif text-2xl font-semibold text-emerald-950">
              {initialUlama ? 'Sunting Profil Ulama' : 'Tambah Tokoh Ulama Nusantara'}
            </h1>
            <p className="text-xs text-ink-500">
              Wilayah bertingkat membaca 100% dari database PostgreSQL lokal (tanpa ketergantungan
              runtime ke API eksternal).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {initialUlama ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleDeleteUlama}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </button>
          ) : null}
          <button
            type="button"
            disabled={isPending}
            onClick={handleSave}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-900 px-4 text-xs font-semibold text-parchment-50 hover:bg-emerald-800 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {isPending ? 'Menyimpan…' : 'Simpan Profil'}
          </button>
        </div>
      </div>

      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {/* Identity Card */}
          <div className="grid gap-3 rounded-xl border border-parchment-300 bg-white p-5 text-xs shadow-xs sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-ink-700">Nama Lengkap</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (!slugEdited) setSlug(slugifyTitle(e.target.value));
                }}
                placeholder="Syaikh Muhammad Nawawi al-Bantani"
                className="h-10 w-full rounded-lg border border-parchment-300 px-3 text-sm font-medium outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-ink-700">Nama Arab</label>
              <input
                type="text"
                lang="ar"
                dir="rtl"
                value={arabicName}
                onChange={(e) => setArabicName(e.target.value)}
                placeholder="الشيخ محمد نووي البنتني"
                className="font-arab h-10 w-full rounded-lg border border-parchment-300 px-3 text-right text-base outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-ink-700">Slug URL</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(slugifyTitle(e.target.value));
                }}
                className="h-10 w-full rounded-lg border border-parchment-300 px-3 font-mono outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-ink-700">Gelar / Laqab</label>
              <input
                type="text"
                value={epithet}
                onChange={(e) => setEpithet(e.target.value)}
                placeholder="Sayyidul Ulama al-Hijaz"
                className="h-9 w-full rounded-lg border border-parchment-300 px-3 outline-none focus:border-emerald-700"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-ink-700">Pesantren / Afiliasi</label>
              <input
                type="text"
                value={pesantrenName}
                onChange={(e) => setPesantrenName(e.target.value)}
                placeholder="Pesantren Tebuireng"
                className="h-9 w-full rounded-lg border border-parchment-300 px-3 outline-none focus:border-emerald-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-semibold text-ink-700">Tahun Lahir (M)</label>
                <input
                  type="number"
                  value={birthYear}
                  onChange={(e) => setBirthYear(e.target.value)}
                  placeholder="1813"
                  className="h-9 w-full rounded-lg border border-parchment-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-ink-700">Tahun Wafat (M)</label>
                <input
                  type="number"
                  value={deathYear}
                  onChange={(e) => setDeathYear(e.target.value)}
                  placeholder="1897"
                  className="h-9 w-full rounded-lg border border-parchment-300 px-3"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-ink-700">Rentang Hijriah</label>
              <input
                type="text"
                value={hijriSpan}
                onChange={(e) => setHijriSpan(e.target.value)}
                placeholder="1230–1314 H"
                className="h-9 w-full rounded-lg border border-parchment-300 px-3"
              />
            </div>
          </div>

          {/* Bio Editor */}
          <div>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-950">
              Biografi &amp; Rihlah Keilmuan
            </h2>
            <TiptapEditor initialHtml={bio.html} onChange={setBio} />
          </div>

          {/* Works Management (when editing existing record) */}
          {initialUlama ? (
            <div className="space-y-3 rounded-xl border border-parchment-300 bg-white p-5 text-xs shadow-xs">
              <div className="flex items-center gap-2">
                <BookPlus className="h-4 w-4 text-emerald-900" />
                <h2 className="font-serif text-lg font-semibold text-emerald-950">
                  Karya Kitab &amp; Manuskrip ({initialUlama.works.length})
                </h2>
              </div>

              <div className="grid gap-2 sm:grid-cols-5">
                <input
                  type="text"
                  value={workTitleLatin}
                  onChange={(e) => setWorkTitleLatin(e.target.value)}
                  placeholder="Judul Latin"
                  className="h-9 rounded-lg border border-parchment-300 px-2.5 sm:col-span-2"
                />
                <input
                  type="text"
                  lang="ar"
                  dir="rtl"
                  value={workTitleAr}
                  onChange={(e) => setWorkTitleAr(e.target.value)}
                  placeholder="العنوان العربي"
                  className="font-arab h-9 rounded-lg border border-parchment-300 px-2.5 text-right"
                />
                <input
                  type="text"
                  value={workField}
                  onChange={(e) => setWorkField(e.target.value)}
                  placeholder="Bidang (Fikih)"
                  className="h-9 rounded-lg border border-parchment-300 px-2.5"
                />
                <select
                  value={workType}
                  onChange={(e) => setWorkType(e.target.value as typeof workType)}
                  className="h-9 rounded-lg border border-parchment-300 bg-white px-2"
                >
                  <option value="kitab_cetak">Kitab Cetak</option>
                  <option value="manuskrip">Manuskrip</option>
                  <option value="risalah">Risalah</option>
                  <option value="terjemah">Terjemah</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={workYear}
                  onChange={(e) => setWorkYear(e.target.value)}
                  placeholder="Tahun tulis (opsional)"
                  className="h-9 w-48 rounded-lg border border-parchment-300 px-2.5"
                />
                <button
                  type="button"
                  disabled={isPending || !workTitleLatin.trim()}
                  onClick={handleAddWork}
                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-emerald-900 px-4 font-semibold text-parchment-50 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Karya
                </button>
              </div>

              {initialUlama.works.length > 0 ? (
                <ul className="divide-y divide-parchment-200 pt-2">
                  {initialUlama.works.map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <strong className="text-emerald-950">{w.titleLatin}</strong>
                        {w.titleAr ? (
                          <span lang="ar" dir="rtl" className="font-arab ml-2 text-ink-600">
                            {w.titleAr}
                          </span>
                        ) : null}
                        <p className="text-[11px] text-ink-500">
                          {w.field} · {w.workType}
                          {w.yearWritten ? ` · ${w.yearWritten}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          startTransition(async () => {
                            await deleteUlamaWorkAction(w.id, initialUlama.id);
                            router.refresh();
                          })
                        }
                        className="rounded-md border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                        aria-label={`Hapus ${w.titleLatin}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Right Sidebar: Local Regions & Sanad */}
        <aside className="space-y-4">
          <div className="space-y-3 rounded-xl border border-parchment-300 bg-white p-4 text-xs shadow-xs">
            <h2 className="font-bold uppercase tracking-wide text-emerald-950">
              Domisili Bertingkat (DB Lokal)
            </h2>
            {provinces.length === 0 ? (
              <p className="rounded-lg bg-amber-50 p-2.5 text-[11px] text-amber-900">
                Tabel wilayah lokal kosong. Jalankan <code>bun run regions:sync</code> untuk mengisi
                data dari <code>wilayah.id</code> ke PostgreSQL.
              </p>
            ) : null}

            <div>
              <label className="mb-1 block font-medium text-ink-700">Provinsi</label>
              <select
                value={provinceId}
                onChange={(e) => {
                  setProvinceId(e.target.value);
                  setRegencyId('');
                  setDistrictId('');
                  setVillageId('');
                  setRegencies([]);
                  setDistricts([]);
                  setVillages([]);
                }}
                className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-2.5"
              >
                <option value="">— Pilih Provinsi —</option>
                {provinces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium text-ink-700">Kabupaten / Kota</label>
              <select
                value={regencyId}
                disabled={!provinceId}
                onChange={(e) => {
                  setRegencyId(e.target.value);
                  setDistrictId('');
                  setVillageId('');
                  setDistricts([]);
                  setVillages([]);
                }}
                className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-2.5 disabled:bg-parchment-100"
              >
                <option value="">— Pilih Kab/Kota —</option>
                {regencies.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium text-ink-700">Kecamatan</label>
              <select
                value={districtId}
                disabled={!regencyId}
                onChange={(e) => {
                  setDistrictId(e.target.value);
                  setVillageId('');
                  setVillages([]);
                }}
                className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-2.5 disabled:bg-parchment-100"
              >
                <option value="">— Pilih Kecamatan —</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium text-ink-700">Desa / Kelurahan</label>
              <select
                value={villageId}
                disabled={!districtId}
                onChange={(e) => setVillageId(e.target.value)}
                className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-2.5 disabled:bg-parchment-100"
              >
                <option value="">— Pilih Desa/Kel —</option>
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-parchment-300 bg-white p-4 text-xs shadow-xs">
            <h2 className="font-bold uppercase tracking-wide text-emerald-950">
              Bidang &amp; Media
            </h2>
            <div>
              <label className="mb-1 block font-medium text-ink-700">
                Bidang Keilmuan (pisahkan koma)
              </label>
              <input
                type="text"
                value={fieldsInput}
                onChange={(e) => setFieldsInput(e.target.value)}
                placeholder="Fikih, Tafsir, Tasawuf"
                className="h-9 w-full rounded-lg border border-parchment-300 px-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-ink-700">URL Potret</label>
              <input
                type="text"
                value={portraitKey}
                onChange={(e) => setPortraitKey(e.target.value)}
                placeholder="/images/portrait-ulama-1.jpg"
                className="h-9 w-full rounded-lg border border-parchment-300 px-2.5"
              />
            </div>
            <label className="flex items-center gap-2 font-medium text-ink-700">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-emerald-900"
              />
              Tokoh Pilihan Beranda
            </label>
          </div>

          {initialUlama ? (
            <div className="space-y-3 rounded-xl border border-parchment-300 bg-white p-4 text-xs shadow-xs">
              <div className="flex items-center gap-1.5">
                <GitBranch className="h-4 w-4 text-emerald-900" />
                <h2 className="font-bold uppercase tracking-wide text-emerald-950">
                  Jejaring Sanad
                </h2>
              </div>

              <select
                value={sanadDirection}
                onChange={(e) => setSanadDirection(e.target.value as typeof sanadDirection)}
                className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-2"
              >
                <option value="student_of">Belajar kepada (Guru)</option>
                <option value="teacher_of">Mengajar (Murid)</option>
              </select>
              <select
                value={peerUlamaId}
                onChange={(e) => setPeerUlamaId(e.target.value)}
                className="h-9 w-full rounded-lg border border-parchment-300 bg-white px-2"
              >
                <option value="">— Pilih Tokoh —</option>
                {ulamaOptions
                  .filter((o) => o.id !== initialUlama.id)
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.fullName}
                    </option>
                  ))}
              </select>
              <input
                type="text"
                value={sanadField}
                onChange={(e) => setSanadField(e.target.value)}
                placeholder="Bidang sanad"
                className="h-9 w-full rounded-lg border border-parchment-300 px-2.5"
              />
              <button
                type="button"
                disabled={isPending || !peerUlamaId}
                onClick={handleAddSanad}
                className="h-9 w-full rounded-lg bg-emerald-900 font-semibold text-parchment-50 disabled:opacity-50"
              >
                Tambah Relasi Sanad
              </button>

              {[...initialUlama.sanadAsStudent, ...initialUlama.sanadAsTeacher].map((link) => (
                <div
                  key={link.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-parchment-50 p-2"
                >
                  <div>
                    <strong className="block text-[11px] text-emerald-950">
                      {link.teacherName} → {link.studentName}
                    </strong>
                    <span className="text-[10.5px] text-ink-500">{link.sanadField}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      startTransition(async () => {
                        await deleteSanadRelationAction(link.id, initialUlama.id);
                        router.refresh();
                      })
                    }
                    className="text-red-600 hover:text-red-800"
                    aria-label="Hapus relasi sanad"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
