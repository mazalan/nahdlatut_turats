import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { asc } from 'drizzle-orm';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { AdminSanadManagerClient } from '@/components/features/sanad/AdminSanadManagerClient';
import { db } from '@/db';
import { ulama, ulamaSanad } from '@/db/schema';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminUlamaSanadPage() {
  const access = await checkMenuPageAccess('ulama');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/ulama/sanad');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Jaringan Sanad" roleName={access.ctx.roleName} />;
  }

  let ulamaOptions: { id: string; fullName: string }[] = [];
  let edges: {
    id: string;
    teacherName: string;
    studentName: string;
    sanadField: string;
    sourceNote: string | null;
  }[] = [];

  try {
    const [uRows, eRows] = await Promise.all([
      db
        .select({ id: ulama.id, fullName: ulama.fullName })
        .from(ulama)
        .orderBy(asc(ulama.fullName)),
      db.select().from(ulamaSanad),
    ]);
    ulamaOptions = uRows;
    const nameMap = new Map(uRows.map((u) => [u.id, u.fullName]));
    edges = eRows.map((e) => ({
      id: e.id,
      teacherName: nameMap.get(e.teacherUlamaId) ?? e.teacherUlamaId,
      studentName: nameMap.get(e.studentUlamaId) ?? e.studentUlamaId,
      sanadField: e.sanadField,
      sourceNote: e.sourceNote,
    }));
  } catch {
    // Graceful empty view if DB is offline
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <Link
            href="/admin/ulama"
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-fg-muted hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Direktori Ulama
          </Link>
          <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">
            Manajemen Jaringan Sanad
          </h1>
          <p className="mt-1 text-xs text-fg-muted">
            Hubungkan relasi Guru → Murid beserta bidang dan kitab tsabat. Seluruh perubahan tampil
            otomatis pada kanvas interaktif <code>/peta-sanad</code>.
          </p>
        </div>
      </div>

      <AdminSanadManagerClient ulamaOptions={ulamaOptions} edges={edges} />
    </div>
  );
}
