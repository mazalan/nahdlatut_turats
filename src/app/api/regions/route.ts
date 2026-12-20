import { NextResponse } from 'next/server';
import {
  listDistrictsByRegency,
  listProvinces,
  listRegenciesByProvince,
  listVillagesByDistrict,
  type RegionOption,
} from '@/lib/dal/regions';
import { regionQuerySchema } from '@/lib/validators/ulama';

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const parsed = regionQuerySchema.safeParse({
    level: searchParams.get('level') ?? 'provinces',
    parentId: searchParams.get('parentId') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Parameter wilayah tidak valid.' },
      { status: 400 },
    );
  }

  try {
    let data: RegionOption[] = [];
    if (parsed.data.level === 'provinces') {
      data = await listProvinces();
    } else if (parsed.data.level === 'regencies' && parsed.data.parentId) {
      data = await listRegenciesByProvince(parsed.data.parentId);
    } else if (parsed.data.level === 'districts' && parsed.data.parentId) {
      data = await listDistrictsByRegency(parsed.data.parentId);
    } else if (parsed.data.level === 'villages' && parsed.data.parentId) {
      data = await listVillagesByDistrict(parsed.data.parentId);
    }

    return NextResponse.json(
      { source: 'database', level: parsed.data.level, data },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      },
    );
  } catch {
    return NextResponse.json(
      {
        source: 'empty',
        level: parsed.data.level,
        data: [],
        warning: 'Database wilayah lokal belum tersedia. Jalankan db:migrate dan regions:sync.',
      },
      { status: 200 },
    );
  }
}
