import 'server-only';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  districts,
  provinces,
  regencies,
  ulama,
  ulamaSanad,
  ulamaWorks,
  villages,
} from '@/db/schema';
import { getArabicIndexLetter, getLatinIndexLetter, inferCenturyFromYear } from '@/lib/arabic';
import { ULAMA_PROFILES } from '@/lib/data/seed-content';

export interface AdminUlamaListItem {
  id: string;
  slug: string;
  fullName: string;
  arabicName: string | null;
  pesantrenName: string | null;
  provinceName: string | null;
  regencyName: string | null;
  century: number | null;
  workCount: number;
  isFeatured: boolean;
}

export interface UlamaWorkItem {
  id: string;
  ulamaId: string;
  titleLatin: string;
  titleAr: string | null;
  field: string;
  workType: 'kitab_cetak' | 'manuskrip' | 'risalah' | 'terjemah';
  yearWritten: string | null;
  publisherInfo: string | null;
  summary: string;
}

export interface UlamaSanadLink {
  id: string;
  teacherUlamaId: string;
  teacherName: string;
  studentUlamaId: string;
  studentName: string;
  sanadField: string;
  sourceNote: string | null;
}

export interface AdminUlamaDetail {
  id: string;
  slug: string;
  fullName: string;
  arabicName: string | null;
  epithet: string | null;
  birthYear: number | null;
  deathYear: number | null;
  hijriSpan: string | null;
  pesantrenName: string | null;
  provinceId: string | null;
  regencyId: string | null;
  districtId: string | null;
  villageId: string | null;
  primaryFields: string[];
  bioHtml: string;
  portraitKey: string | null;
  isFeatured: boolean;
  works: UlamaWorkItem[];
  sanadAsTeacher: UlamaSanadLink[];
  sanadAsStudent: UlamaSanadLink[];
}

export interface UlamaIndexEntry {
  slug: string;
  fullName: string;
  arabicName: string | null;
  epithet: string | null;
  pesantrenName: string | null;
  provinceName: string;
  regencyName: string | null;
  century: number | null;
  spanLabel: string;
  latinLetter: string;
  arabicLetter: string | null;
  fields: string[];
  works: { titleLatin: string; titleAr: string | null; field: string; workType: string }[];
}

export interface UlamaIndexPayload {
  source: 'database' | 'fallback';
  entries: UlamaIndexEntry[];
  provinceCounts: { name: string; count: number }[];
  centuryCounts: { century: number; count: number }[];
  fieldCounts: { field: string; count: number }[];
}

export async function getAdminUlamaOptions(): Promise<{ id: string; fullName: string }[]> {
  try {
    return await db
      .select({ id: ulama.id, fullName: ulama.fullName })
      .from(ulama)
      .orderBy(asc(ulama.fullName));
  } catch {
    return [];
  }
}

export async function getAdminUlamaList(limit = 60): Promise<{
  source: 'database' | 'fallback';
  items: AdminUlamaListItem[];
}> {
  try {
    const rows = await db
      .select({
        id: ulama.id,
        slug: ulama.slug,
        fullName: ulama.fullName,
        arabicName: ulama.arabicName,
        pesantrenName: ulama.pesantrenName,
        provinceName: provinces.name,
        regencyName: regencies.name,
        century: ulama.century,
        isFeatured: ulama.isFeatured,
        workCount: sql<number>`count(${ulamaWorks.id})::int`,
      })
      .from(ulama)
      .leftJoin(provinces, eq(ulama.provinceId, provinces.id))
      .leftJoin(regencies, eq(ulama.regencyId, regencies.id))
      .leftJoin(ulamaWorks, eq(ulama.id, ulamaWorks.ulamaId))
      .groupBy(ulama.id, provinces.name, regencies.name)
      .orderBy(desc(ulama.isFeatured), asc(ulama.fullName))
      .limit(limit);

    return { source: 'database', items: rows };
  } catch {
    return {
      source: 'fallback',
      items: ULAMA_PROFILES.map((u, i) => ({
        id: `demo-ulama-${i + 1}`,
        slug: u.slug,
        fullName: u.fullName,
        arabicName: u.arabicName,
        pesantrenName: u.pesantren,
        provinceName: u.province,
        regencyName: u.regency,
        century: inferCenturyFromYear(u.deathYear, u.birthYear),
        workCount: u.works.length,
        isFeatured: i < 2,
      })),
    };
  }
}

export async function getAdminUlamaDetail(id: string): Promise<AdminUlamaDetail | null> {
  try {
    const [row] = await db
      .select({
        id: ulama.id,
        slug: ulama.slug,
        fullName: ulama.fullName,
        arabicName: ulama.arabicName,
        epithet: ulama.epithet,
        birthYear: ulama.birthYear,
        deathYear: ulama.deathYear,
        hijriSpan: ulama.hijriSpan,
        pesantrenName: ulama.pesantrenName,
        provinceId: ulama.provinceId,
        regencyId: ulama.regencyId,
        districtId: ulama.districtId,
        villageId: ulama.villageId,
        primaryFields: ulama.primaryFields,
        bioHtml: ulama.bioHtml,
        portraitKey: ulama.portraitKey,
        isFeatured: ulama.isFeatured,
      })
      .from(ulama)
      .where(eq(ulama.id, id))
      .limit(1);

    if (!row) return null;

    const [works, sanadRows] = await Promise.all([
      db
        .select({
          id: ulamaWorks.id,
          ulamaId: ulamaWorks.ulamaId,
          titleLatin: ulamaWorks.titleLatin,
          titleAr: ulamaWorks.titleAr,
          field: ulamaWorks.field,
          workType: ulamaWorks.workType,
          yearWritten: ulamaWorks.yearWritten,
          publisherInfo: ulamaWorks.publisherInfo,
          summary: ulamaWorks.summary,
        })
        .from(ulamaWorks)
        .where(eq(ulamaWorks.ulamaId, id))
        .orderBy(asc(ulamaWorks.titleLatin)),
      db
        .select({
          id: ulamaSanad.id,
          teacherUlamaId: ulamaSanad.teacherUlamaId,
          studentUlamaId: ulamaSanad.studentUlamaId,
          sanadField: ulamaSanad.sanadField,
          sourceNote: ulamaSanad.sourceNote,
        })
        .from(ulamaSanad),
    ]);

    const nameRows = await db
      .select({ id: ulama.id, fullName: ulama.fullName })
      .from(ulama);
    const nameMap = new Map(nameRows.map((n) => [n.id, n.fullName]));

    const sanadAsTeacher: UlamaSanadLink[] = [];
    const sanadAsStudent: UlamaSanadLink[] = [];

    for (const s of sanadRows) {
      const link: UlamaSanadLink = {
        ...s,
        teacherName: nameMap.get(s.teacherUlamaId) ?? s.teacherUlamaId,
        studentName: nameMap.get(s.studentUlamaId) ?? s.studentUlamaId,
      };
      if (s.teacherUlamaId === id) sanadAsTeacher.push(link);
      if (s.studentUlamaId === id) sanadAsStudent.push(link);
    }

    return { ...row, works, sanadAsTeacher, sanadAsStudent };
  } catch {
    return null;
  }
}

export async function getRegionNamesByIds(ids: {
  provinceId?: string | null;
  regencyId?: string | null;
  districtId?: string | null;
  villageId?: string | null;
}): Promise<{
  province: string | null;
  regency: string | null;
  district: string | null;
  village: string | null;
}> {
  const [prov, reg, dist, vill] = await Promise.all([
    ids.provinceId
      ? db.select({ name: provinces.name }).from(provinces).where(eq(provinces.id, ids.provinceId)).limit(1)
      : Promise.resolve([]),
    ids.regencyId
      ? db.select({ name: regencies.name }).from(regencies).where(eq(regencies.id, ids.regencyId)).limit(1)
      : Promise.resolve([]),
    ids.districtId
      ? db.select({ name: districts.name }).from(districts).where(eq(districts.id, ids.districtId)).limit(1)
      : Promise.resolve([]),
    ids.villageId
      ? db.select({ name: villages.name }).from(villages).where(eq(villages.id, ids.villageId)).limit(1)
      : Promise.resolve([]),
  ]);

  return {
    province: prov[0]?.name ?? null,
    regency: reg[0]?.name ?? null,
    district: dist[0]?.name ?? null,
    village: vill[0]?.name ?? null,
  };
}

function buildCounts(entries: UlamaIndexEntry[]): {
  provinceCounts: { name: string; count: number }[];
  centuryCounts: { century: number; count: number }[];
  fieldCounts: { field: string; count: number }[];
} {
  const provMap = new Map<string, number>();
  const centMap = new Map<number, number>();
  const fieldMap = new Map<string, number>();

  for (const e of entries) {
    provMap.set(e.provinceName, (provMap.get(e.provinceName) ?? 0) + 1);
    if (e.century) centMap.set(e.century, (centMap.get(e.century) ?? 0) + 1);
    for (const f of e.fields) {
      fieldMap.set(f, (fieldMap.get(f) ?? 0) + 1);
    }
  }

  return {
    provinceCounts: Array.from(provMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    centuryCounts: Array.from(centMap.entries())
      .map(([century, count]) => ({ century, count }))
      .sort((a, b) => a.century - b.century),
    fieldCounts: Array.from(fieldMap.entries())
      .map(([field, count]) => ({ field, count }))
      .sort((a, b) => b.count - a.count || a.field.localeCompare(b.field)),
  };
}

export async function getPublicUlamaIndex(): Promise<UlamaIndexPayload> {
  try {
    const [ulamaRows, workRows] = await Promise.all([
      db
        .select({
          id: ulama.id,
          slug: ulama.slug,
          fullName: ulama.fullName,
          arabicName: ulama.arabicName,
          epithet: ulama.epithet,
          birthYear: ulama.birthYear,
          deathYear: ulama.deathYear,
          century: ulama.century,
          hijriSpan: ulama.hijriSpan,
          indexLetterLatin: ulama.indexLetterLatin,
          indexLetterArabic: ulama.indexLetterArabic,
          pesantrenName: ulama.pesantrenName,
          provinceName: provinces.name,
          regencyName: regencies.name,
          primaryFields: ulama.primaryFields,
        })
        .from(ulama)
        .leftJoin(provinces, eq(ulama.provinceId, provinces.id))
        .leftJoin(regencies, eq(ulama.regencyId, regencies.id))
        .orderBy(asc(ulama.fullName)),
      db
        .select({
          ulamaId: ulamaWorks.ulamaId,
          titleLatin: ulamaWorks.titleLatin,
          titleAr: ulamaWorks.titleAr,
          field: ulamaWorks.field,
          workType: ulamaWorks.workType,
        })
        .from(ulamaWorks)
        .orderBy(asc(ulamaWorks.titleLatin)),
    ]);

    if (ulamaRows.length === 0) {
      throw new Error('Empty ulama table — use seed fallback');
    }

    const worksByUlama = new Map<string, UlamaIndexEntry['works']>();
    for (const w of workRows) {
      const list = worksByUlama.get(w.ulamaId) ?? [];
      list.push({
        titleLatin: w.titleLatin,
        titleAr: w.titleAr,
        field: w.field,
        workType: w.workType,
      });
      worksByUlama.set(w.ulamaId, list);
    }

    const entries: UlamaIndexEntry[] = ulamaRows.map((r) => ({
      slug: r.slug,
      fullName: r.fullName,
      arabicName: r.arabicName,
      epithet: r.epithet,
      pesantrenName: r.pesantrenName,
      provinceName: r.provinceName ?? 'Nusantara',
      regencyName: r.regencyName,
      century: r.century ?? inferCenturyFromYear(r.deathYear, r.birthYear),
      spanLabel:
        r.birthYear || r.deathYear
          ? `${r.birthYear ?? '?'}–${r.deathYear ?? 'kini'} M`
          : (r.hijriSpan ?? '—'),
      latinLetter: r.indexLetterLatin ?? getLatinIndexLetter(r.fullName),
      arabicLetter: r.indexLetterArabic ?? getArabicIndexLetter(r.arabicName),
      fields: r.primaryFields,
      works: worksByUlama.get(r.id) ?? [],
    }));

    return {
      source: 'database',
      entries,
      ...buildCounts(entries),
    };
  } catch {
    const entries: UlamaIndexEntry[] = ULAMA_PROFILES.map((u) => {
      return {
        slug: u.slug,
        fullName: u.fullName,
        arabicName: u.arabicName,
        epithet: u.epithet,
        pesantrenName: u.pesantren,
        provinceName: u.province,
        regencyName: u.regency,
        century: inferCenturyFromYear(u.deathYear, u.birthYear),
        spanLabel: u.yearsLabel,
        latinLetter: getLatinIndexLetter(u.fullName),
        arabicLetter: getArabicIndexLetter(u.arabicName),
        fields: [...u.fields],
        works: u.works.map((w) => ({
          titleLatin: w.title,
          titleAr: null,
          field: w.tag,
          workType: 'kitab_cetak',
        })),
      };
    });

    return {
      source: 'fallback',
      entries,
      ...buildCounts(entries),
    };
  }
}
