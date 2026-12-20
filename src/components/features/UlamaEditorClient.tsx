'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, BookPlus, GitBranch, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  addSanadRelationAction,
  deleteSanadRelationAction,
  deleteUlamaAction,
  deleteUlamaWorkAction,
  saveUlamaAction,
  saveUlamaWorkAction,
} from '@/app/admin/ulama/actions';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { RegionOption } from '@/lib/dal/regions';
import type { AdminUlamaDetail } from '@/lib/dal/ulama';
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

const INPUT_CLS =
  'h-9 w-full rounded-lg border border-line bg-surface-soft px-3 text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand disabled:opacity-50';

export function UlamaEditorClient({ initialUlama, ulamaOptions }: UlamaEditorClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [deleteUlamaOpen, setDeleteUlamaOpen] = useState(false);

  const [fullName, setFullName] = useState(initialUlama?.fullName ?? '');
  const [slug, setSlug] = useState(initialUlama?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initialUlama));
  const [arabicName, setArabicName] = useState(initialUlama?.arabicName ?? '');
  const [epithet, setEpithet] = useState(initialUlama?.epithet ?? '');
  const [birthYear, setBirthYear] = useState(
    initialUlama?.birthYear ? String(initialUlama.birthYear) : '',
  );
  const [deathYear, setDeathYear] = useState(
    initialUlama?.deathYear ? String(initialUlama.deathYear) : '',
  );
  const [hijriSpan, setHijriSpan] = useState(initialUlama?.hijriSpan ?? '');
  const [pesantrenName, setPesantrenName] = useState(initialUlama?.pesantrenName ?? '');
  const [fieldsInput, setFieldsInput] = useState(initialUlama?.primaryFields.join(', ') ?? '');
  const [portraitKey, setPortraitKey] = useState(initialUlama?.portraitKey ?? '');
  const [isFeatured, setIsFeatured] = useState(initialUlama?.isFeatured ?? false);
  const [bio, setBio] = useState<TiptapEditorValue>({
    html: initialUlama?.bioHtml ?? '<p></p>',
    json: {},
  });

  const [provinceId, setProvinceId] = useState(initialUlama?.provinceId ?? '');
  const [regencyId, setRegencyId] = useState(initialUlama?.regencyId ?? '');
  const [districtId, setDistrictId] = useState(initialUlama?.districtId ?? '');
  const [villageId, setVillageId] = useState(initialUlama?.villageId ?? '');
  const [provinces, setProvinces] = useState<RegionOption[]>([]);
  const [regencies, setRegencies] = useState<RegionOption[]>([]);
  const [districts, setDistricts] = useState<RegionOption[]>([]);
  const [villages, setVillages] = useState<RegionOption[]>([]);

  const [workTitleLatin, setWorkTitleLatin] = useState('');
  const [workTitleAr, setWorkTitleAr] = useState('');
  const [workField, setWorkField] = useState('Fikih');
  const [workType, setWorkType] = useState<'kitab_cetak' | 'manuskrip' | 'risalah' | 'terjemah'>(
    'kitab_cetak',
  );
  const [workYear, setWorkYear] = useState('');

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
      if (res.ok) {
        toast.success(res.message);
        if (!initialUlama && res.id) {
          router.push(`/admin/ulama/${res.id}`);
        } else {
          router.refresh();
        }
      } else {
        toast.error(res.message);
      }
    });
  }

  function confirmDeleteUlama(): void {
    if (!initialUlama) return;
    startTransition(async () => {
      const res = await deleteUlamaAction(initialUlama.id);
      if (res.ok) {
        toast.success(res.message);
        router.push('/admin/ulama');
      } else {
        toast.error(res.message);
      }
      setDeleteUlamaOpen(false);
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
      if (res.ok) {
        toast.success(res.message);
        setWorkTitleLatin('');
        setWorkTitleAr('');
        setWorkYear('');
        router.refresh();
      } else {
        toast.error(res.message);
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
      if (res.ok) {
        toast.success(res.message);
        setPeerUlamaId('');
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/admin/ulama"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg-secondary hover:bg-surface-elevated"
            aria-label="Kembali ke direktori ulama"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="font-serif truncate text-2xl font-semibold text-fg">
              {initialUlama ? 'Sunting Profil Ulama' : 'Tambah Tokoh Ulama Nusantara'}
            </h1>
            <p className="text-xs text-fg-muted">
              Wilayah bertingkat membaca 100% dari database PostgreSQL lokal.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {initialUlama ? (
            <Button
              variant="outline"
              size="sm"
              className="border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/15"
              disabled={isPending}
              onClick={() => setDeleteUlamaOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </Button>
          ) : null}
          <Button size="sm" loading={isPending} onClick={handleSave}>
            <Save className="h-3.5 w-3.5" />
            Simpan Profil
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 text-xs shadow-xs sm:grid-cols-2 sm:p-5">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-fg-secondary">Nama Lengkap</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (!slugEdited) setSlug(slugifyTitle(e.target.value));
                }}
                placeholder="Syaikh Muhammad Nawawi al-Bantani"
                className="h-10 w-full rounded-lg border border-line bg-surface-soft px-3 text-sm font-medium text-fg placeholder:text-fg-muted outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">Nama Arab</label>
              <input
                type="text"
                lang="ar"
                dir="rtl"
                value={arabicName}
                onChange={(e) => setArabicName(e.target.value)}
                placeholder="الشيخ محمد نووي البنتني"
                className="font-arab h-10 w-full rounded-lg border border-line bg-surface-soft px-3 text-right text-base text-fg placeholder:text-fg-muted outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">Slug URL</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(slugifyTitle(e.target.value));
                }}
                className={`${INPUT_CLS} h-10 font-mono`}
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">Gelar / Laqab</label>
              <input
                type="text"
                value={epithet}
                onChange={(e) => setEpithet(e.target.value)}
                placeholder="Sayyidul Ulama al-Hijaz"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">
                Pesantren / Afiliasi
              </label>
              <input
                type="text"
                value={pesantrenName}
                onChange={(e) => setPesantrenName(e.target.value)}
                placeholder="Pesantren Tebuireng"
                className={INPUT_CLS}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-semibold text-fg-secondary">Lahir (M)</label>
                <input
                  type="number"
                  value={birthYear}
                  onChange={(e) => setBirthYear(e.target.value)}
                  placeholder="1813"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-fg-secondary">Wafat (M)</label>
                <input
                  type="number"
                  value={deathYear}
                  onChange={(e) => setDeathYear(e.target.value)}
                  placeholder="1897"
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-fg-secondary">Rentang Hijriah</label>
              <input
                type="text"
                value={hijriSpan}
                onChange={(e) => setHijriSpan(e.target.value)}
                placeholder="1230–1314 H"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-xs font-bold tracking-wide text-fg uppercase">
              Biografi &amp; Rihlah Keilmuan
            </h2>
            <TiptapEditor initialHtml={bio.html} onChange={setBio} />
          </div>

          {initialUlama ? (
            <div className="space-y-3 rounded-xl border border-line bg-surface p-4 text-xs shadow-xs sm:p-5">
              <div className="flex items-center gap-2">
                <BookPlus className="h-4 w-4 text-brand" />
                <h2 className="font-serif text-lg font-semibold text-fg">
                  Karya Kitab &amp; Manuskrip ({initialUlama.works.length})
                </h2>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                <input
                  type="text"
                  value={workTitleLatin}
                  onChange={(e) => setWorkTitleLatin(e.target.value)}
                  placeholder="Judul Latin"
                  className={`${INPUT_CLS} lg:col-span-2`}
                />
                <input
                  type="text"
                  lang="ar"
                  dir="rtl"
                  value={workTitleAr}
                  onChange={(e) => setWorkTitleAr(e.target.value)}
                  placeholder="العنوان العربي"
                  className="font-arab h-9 w-full rounded-lg border border-line bg-surface-soft px-2.5 text-right text-fg placeholder:text-fg-muted outline-none focus:border-brand"
                />
                <input
                  type="text"
                  value={workField}
                  onChange={(e) => setWorkField(e.target.value)}
                  placeholder="Bidang (Fikih)"
                  className={INPUT_CLS}
                />
                <select
                  value={workType}
                  onChange={(e) => setWorkType(e.target.value as typeof workType)}
                  className={INPUT_CLS}
                >
                  <option value="kitab_cetak">Kitab Cetak</option>
                  <option value="manuskrip">Manuskrip</option>
                  <option value="risalah">Risalah</option>
                  <option value="terjemah">Terjemah</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={workYear}
                  onChange={(e) => setWorkYear(e.target.value)}
                  placeholder="Tahun tulis (opsional)"
                  className="h-9 w-48 rounded-lg border border-line bg-surface-soft px-2.5 text-xs text-fg placeholder:text-fg-muted outline-none focus:border-brand"
                />
                <Button
                  size="sm"
                  disabled={isPending || !workTitleLatin.trim()}
                  onClick={handleAddWork}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Karya
                </Button>
              </div>

              {initialUlama.works.length > 0 ? (
                <ul className="divide-y divide-line pt-2">
                  {initialUlama.works.map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <strong className="text-fg">{w.titleLatin}</strong>
                        {w.titleAr ? (
                          <span lang="ar" dir="rtl" className="font-arab ml-2 text-fg-secondary">
                            {w.titleAr}
                          </span>
                        ) : null}
                        <p className="text-[11px] text-fg-muted">
                          {w.field} · {w.workType}
                          {w.yearWritten ? ` · ${w.yearWritten}` : ''}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-lg border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/15"
                        onClick={() =>
                          startTransition(async () => {
                            await deleteUlamaWorkAction(w.id, initialUlama.id);
                            toast.success('Karya dihapus.');
                            router.refresh();
                          })
                        }
                        aria-label={`Hapus ${w.titleLatin}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>

        <aside className="space-y-4">
          <div className="space-y-3 rounded-xl border border-line bg-surface p-4 text-xs shadow-xs">
            <h2 className="font-bold tracking-wide text-fg uppercase">
              Domisili Bertingkat (DB Lokal)
            </h2>
            {provinces.length === 0 ? (
              <p className="rounded-lg border border-amber-300/60 bg-amber-50 p-2.5 text-[11px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
                Tabel wilayah lokal kosong. Jalankan <code>bun run regions:sync</code> untuk mengisi
                data ke PostgreSQL.
              </p>
            ) : null}

            <div>
              <label className="mb-1 block font-medium text-fg-secondary">Provinsi</label>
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
                className={INPUT_CLS}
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
              <label className="mb-1 block font-medium text-fg-secondary">Kabupaten / Kota</label>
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
                className={INPUT_CLS}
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
              <label className="mb-1 block font-medium text-fg-secondary">Kecamatan</label>
              <select
                value={districtId}
                disabled={!regencyId}
                onChange={(e) => {
                  setDistrictId(e.target.value);
                  setVillageId('');
                  setVillages([]);
                }}
                className={INPUT_CLS}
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
              <label className="mb-1 block font-medium text-fg-secondary">Desa / Kelurahan</label>
              <select
                value={villageId}
                disabled={!districtId}
                onChange={(e) => setVillageId(e.target.value)}
                className={INPUT_CLS}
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

          <div className="space-y-3 rounded-xl border border-line bg-surface p-4 text-xs shadow-xs">
            <h2 className="font-bold tracking-wide text-fg uppercase">Bidang &amp; Media</h2>
            <div>
              <label className="mb-1 block font-medium text-fg-secondary">
                Bidang Keilmuan (pisahkan koma)
              </label>
              <input
                type="text"
                value={fieldsInput}
                onChange={(e) => setFieldsInput(e.target.value)}
                placeholder="Fikih, Tafsir, Tasawuf"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-fg-secondary">URL Potret</label>
              <input
                type="text"
                value={portraitKey}
                onChange={(e) => setPortraitKey(e.target.value)}
                placeholder="/images/portrait-ulama-1.jpg"
                className={INPUT_CLS}
              />
            </div>
            <label className="flex items-center gap-2 font-medium text-fg-secondary">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#0c3b2e] dark:accent-[#2ea07d]"
              />
              Tokoh Pilihan Beranda
            </label>
          </div>

          {initialUlama ? (
            <div className="space-y-3 rounded-xl border border-line bg-surface p-4 text-xs shadow-xs">
              <div className="flex items-center gap-1.5">
                <GitBranch className="h-4 w-4 text-brand" />
                <h2 className="font-bold tracking-wide text-fg uppercase">Jejaring Sanad</h2>
              </div>

              <select
                value={sanadDirection}
                onChange={(e) => setSanadDirection(e.target.value as typeof sanadDirection)}
                className={INPUT_CLS}
              >
                <option value="student_of">Belajar kepada (Guru)</option>
                <option value="teacher_of">Mengajar (Murid)</option>
              </select>
              <select
                value={peerUlamaId}
                onChange={(e) => setPeerUlamaId(e.target.value)}
                className={INPUT_CLS}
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
                className={INPUT_CLS}
              />
              <Button
                className="w-full"
                size="sm"
                disabled={isPending || !peerUlamaId}
                onClick={handleAddSanad}
              >
                Tambah Relasi Sanad
              </Button>

              {[...initialUlama.sanadAsStudent, ...initialUlama.sanadAsTeacher].map((link) => (
                <div
                  key={link.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-soft p-2"
                >
                  <div className="min-w-0">
                    <strong className="block truncate text-[11px] text-fg">
                      {link.teacherName} → {link.studentName}
                    </strong>
                    <span className="text-[10.5px] text-fg-muted">{link.sanadField}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      startTransition(async () => {
                        await deleteSanadRelationAction(link.id, initialUlama.id);
                        toast.success('Relasi sanad dihapus.');
                        router.refresh();
                      })
                    }
                    className="cursor-pointer text-rose-600 hover:text-rose-800 dark:text-rose-400"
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

      <ConfirmDialog
        open={deleteUlamaOpen}
        onOpenChange={setDeleteUlamaOpen}
        tone="danger"
        title={`Hapus profil "${fullName || 'ulama ini'}"?`}
        description="Profil tokoh beserta relasi karya dan sanadnya akan dihapus permanen dari PostgreSQL."
        confirmLabel="Ya, Hapus Profil"
        loading={isPending}
        onConfirm={confirmDeleteUlama}
      />
    </div>
  );
}
