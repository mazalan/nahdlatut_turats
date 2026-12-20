import { redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { PostEditorClient } from '@/components/features/PostEditorClient';
import { getAdminCategories } from '@/lib/dal/cms';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

export default async function NewAdminPostPage() {
  const access = await checkMenuPageAccess('posts');
  if (access.status === 'unauthenticated') redirect('/login?next=/admin/posts/new');
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Artikel & Wacana" roleName={access.ctx.roleName} />;
  }
  const { categories } = await getAdminCategories();
  return <PostEditorClient categories={categories} />;
}
