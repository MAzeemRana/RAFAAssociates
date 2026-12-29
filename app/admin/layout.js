import { redirect } from 'next/navigation';
import AdminShell from '../../components/admin/AdminShell';
import { currentUser } from '../../lib/session';

export const metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default async function AdminLayout({ children }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role !== 'admin') redirect('/');

  return <AdminShell>{children}</AdminShell>;
}
