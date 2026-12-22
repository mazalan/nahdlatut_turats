import { NextResponse } from 'next/server';
import { listArchiveWorkspace } from '@/lib/dal/archive';
import { requireMenuPermission } from '@/lib/dal/rbac';
import { ForbiddenError, UnauthorizedError } from '@/lib/rbac';

const VALID_SCOPES = new Set(['all', 'mine', 'team', 'shared', 'trash']);

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireMenuPermission('arsip', 'view');
    const url = new URL(request.url);
    const rawScope = url.searchParams.get('scope') ?? 'all';
    const scope = (VALID_SCOPES.has(rawScope) ? rawScope : 'all') as
      | 'all'
      | 'mine'
      | 'team'
      | 'shared'
      | 'trash';

    const payload = await listArchiveWorkspace(
      {
        userId: actor.userId,
        roleId: actor.roleId,
        roleLevel: actor.roleLevel,
        isSuperAdmin: actor.roleLevel >= 100 || actor.role === 'super_admin',
      },
      {
        scope,
        folderId: url.searchParams.get('folderId') || null,
        q: url.searchParams.get('q') ?? '',
        objectType: url.searchParams.get('objectType') ?? 'ALL',
        scriptType: url.searchParams.get('scriptType') ?? 'ALL',
        curationStatus: url.searchParams.get('curationStatus') ?? 'ALL',
        kind: url.searchParams.get('kind') ?? 'ALL',
      },
    );

    return NextResponse.json(payload, { status: 200 });
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat daftar arsip.' },
      { status: 500 },
    );
  }
}
