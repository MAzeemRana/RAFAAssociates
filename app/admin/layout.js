import Link from 'next/link';
import { redirect } from 'next/navigation';
import AdminShell from '../../components/admin/AdminShell';
import { currentUser } from '../../lib/session';

export const metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default async function AdminLayout({ children }) {
  const user = await currentUser();
  if (!user) redirect('/login?destination=admin');
  if (user.role !== 'admin') {
    const unavailable = user.role === null;
    return (
      <section className="admin-gate">
        <h1>{unavailable ? 'Could not verify admin access' : 'This account does not have admin access'}</h1>
        <p>Signed in as <strong>{user.email}</strong>.</p>
        {unavailable ? <p>Try again. If this continues, check the production database connection and role table.</p> : (
          <>
            <p>If this account was promoted in SQL, verify that the role was assigned to this exact Neon Auth user ID in the production database:</p>
            <p><code>{user.id}</code></p>
          </>
        )}
        <Link className="button-secondary" href="/">Back to website</Link>
      </section>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
