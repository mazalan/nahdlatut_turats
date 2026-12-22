import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminPendingApproval } from '@/components/features/AdminPendingApproval';
import { getSessionOrNull } from '@/lib/dal/auth';
import { getAdminContextOrNull } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Menunggu Persetujuan Kontributor',
  robots: { index: false, follow: false },
};

/**
 * Landing page for signed-in accounts that are not admitted to /admin yet.
 * It lives outside the /admin segment so no admin page renders for them.
 */
export default async function ContributorPendingPage() {
  const [session, adminCtx] = await Promise.all([getSessionOrNull(), getAdminContextOrNull()]);
  if (!session) redirect('/login?next=/admin');
  if (adminCtx) redirect('/admin');
  if (session.role === 'pembaca') redirect('/kitab');

  return <AdminPendingApproval userName={session.name} />;
}
