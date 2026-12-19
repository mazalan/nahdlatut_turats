import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { districts, provinces, regencies, villages } from '@/db/schema';

export interface RegionOption {
  id: string;
  code: string;
  name: string;
}

export async function listProvinces(): Promise<RegionOption[]> {
  return db
    .select({ id: provinces.id, code: provinces.code, name: provinces.name })
    .from(provinces)
    .orderBy(asc(provinces.name));
}

export async function listRegenciesByProvince(provinceId: string): Promise<RegionOption[]> {
  return db
    .select({ id: regencies.id, code: regencies.code, name: regencies.name })
    .from(regencies)
    .where(eq(regencies.provinceId, provinceId))
    .orderBy(asc(regencies.name));
}

export async function listDistrictsByRegency(regencyId: string): Promise<RegionOption[]> {
  return db
    .select({ id: districts.id, code: districts.code, name: districts.name })
    .from(districts)
    .where(eq(districts.regencyId, regencyId))
    .orderBy(asc(districts.name));
}

export async function listVillagesByDistrict(districtId: string): Promise<RegionOption[]> {
  return db
    .select({ id: villages.id, code: villages.code, name: villages.name })
    .from(villages)
    .where(eq(villages.districtId, districtId))
    .orderBy(asc(villages.name));
}
