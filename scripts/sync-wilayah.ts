/**
 * One-time / scheduled CLI importer: syncs Indonesian administrative regions
 * from https://wilayah.id/api/*.json into local PostgreSQL tables
 * (`provinces`, `regencies`, `districts`, `villages`).
 *
 * At runtime, the web application NEVER calls wilayah.id — all dropdowns and
 * filters read strictly from local PostgreSQL via `/api/regions`.
 *
 * Usage:
 *   bun run regions:sync                         # Sync provinces + regencies (fast default)
 *   bun run regions:sync --level=all             # Full sync down to villages (83k+ rows)
 *   bun run regions:sync --level=districts --province=35
 *   bun run regions:sync --level=villages --province=35
 */
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../src/db/schema';

interface WilayahApiRow {
  code: string;
  name: string;
}

interface WilayahApiResponse {
  data: WilayahApiRow[];
}

const BASE_URL = 'https://wilayah.id/api';

function parseArg(prefix: string): string | null {
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : null;
}

async function fetchWilayah(path: string, retries = 3): Promise<WilayahApiRow[]> {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(`${BASE_URL}${path}`, {
        headers: { 'User-Agent': 'NahdlatutTurats-RegionSync/1.0' },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${path}`);
      }
      const json = (await res.json()) as WilayahApiResponse;
      return Array.isArray(json.data) ? json.data : [];
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  return [];
}

async function sleep(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL belum diatur di .env');
  }

  const level = parseArg('--level=') ?? 'regencies';
  const provinceFilter = parseArg('--province=');
  const syncRegencies = ['regencies', 'districts', 'villages', 'all'].includes(level);
  const syncDistricts = ['districts', 'villages', 'all'].includes(level);
  const syncVillages = ['villages', 'all'].includes(level);

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    console.log(`[wilayah-sync] level=${level} province=${provinceFilter ?? 'ALL'}`);

    const provincesRaw = await fetchWilayah('/provinces.json');
    const targetProvinces = provinceFilter
      ? provincesRaw.filter((p) => p.code === provinceFilter)
      : provincesRaw;

    if (targetProvinces.length === 0) {
      console.log('Tidak ada provinsi yang cocok.');
      return;
    }

    for (const p of targetProvinces) {
      await db
        .insert(schema.provinces)
        .values({ id: p.code, code: p.code, name: p.name })
        .onConflictDoUpdate({
          target: schema.provinces.code,
          set: { name: p.name },
        });
    }
    console.log(`✓ Provinsi tersinkron: ${targetProvinces.length}`);

    if (!syncRegencies) return;

    let regencyCount = 0;
    let districtCount = 0;
    let villageCount = 0;

    for (const p of targetProvinces) {
      const regenciesRaw = await fetchWilayah(`/regencies/${p.code}.json`);
      for (const r of regenciesRaw) {
        await db
          .insert(schema.regencies)
          .values({ id: r.code, provinceId: p.code, code: r.code, name: r.name })
          .onConflictDoUpdate({
            target: schema.regencies.code,
            set: { provinceId: p.code, name: r.name },
          });
      }
      regencyCount += regenciesRaw.length;
      console.log(`  · ${p.name}: ${regenciesRaw.length} kab/kota`);

      if (!syncDistricts) {
        await sleep(80);
        continue;
      }

      for (const r of regenciesRaw) {
        const districtsRaw = await fetchWilayah(`/districts/${r.code}.json`);
        for (const d of districtsRaw) {
          await db
            .insert(schema.districts)
            .values({ id: d.code, regencyId: r.code, code: d.code, name: d.name })
            .onConflictDoUpdate({
              target: schema.districts.code,
              set: { regencyId: r.code, name: d.name },
            });
        }
        districtCount += districtsRaw.length;

        if (syncVillages) {
          for (const d of districtsRaw) {
            const villagesRaw = await fetchWilayah(`/villages/${d.code}.json`);
            if (villagesRaw.length > 0) {
              await db
                .insert(schema.villages)
                .values(
                  villagesRaw.map((v) => ({
                    id: v.code,
                    districtId: d.code,
                    code: v.code,
                    name: v.name,
                  })),
                )
                .onConflictDoNothing();
              villageCount += villagesRaw.length;
            }
            await sleep(40);
          }
        } else {
          await sleep(40);
        }
      }
    }

    console.log(
      `[selesai] kab/kota=${regencyCount}, kecamatan=${districtCount}, desa/kel=${villageCount}`,
    );
  } finally {
    await pool.end();
  }
}

void main().catch((err: unknown) => {
  console.error('[wilayah-sync] gagal:', err);
  process.exit(1);
});
