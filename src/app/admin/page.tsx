import type { Metadata } from 'next';
import { AdminPanelClient } from '@/components/features/AdminPanelClient';

export const metadata: Metadata = {
  title: 'Admin Dashboard Multi-User RBAC',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminPanelClient />;
}
