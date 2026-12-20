import { notFound, redirect } from 'next/navigation';
import { AdminAccessDenied } from '@/components/features/AdminAccessDenied';
import { PostEditorClient } from '@/components/features/PostEditorClient';
import { getAdminCategories, getAdminPostById } from '@/lib/dal/cms';
import { checkMenuPageAccess } from '@/lib/dal/rbac';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditAdminPostPage({ params }: PageProps) {
  const { id } = await params;
  const access = await checkMenuPageAccess('posts');
  if (access.status === 'unauthenticated') redirect(`/login?next=/admin/posts/${id}`);
  if (access.status === 'forbidden') {
    return <AdminAccessDenied menuLabel="Artikel & Wacana" roleName={access.ctx.roleName} />;
  }
  const [{ categories }, post] = await Promise.all([getAdminCategories(), getAdminPostById(id)]);
  if (!post) {
    notFound();
  }
  return <PostEditorClient categories={categories} initialPost={post} />;
}
