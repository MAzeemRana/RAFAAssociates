'use client';

import { useState } from 'react';
import { LogOut } from 'lucide-react';

export default function AdminSignOut() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function signOut() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error();
      window.location.assign('/login?destination=admin');
    } catch {
      setError('Could not sign out. Try again.');
      setBusy(false);
    }
  }
  return <div>
    <button className="button-secondary" type="button" onClick={signOut} disabled={busy}>
      <LogOut size={16} aria-hidden="true" /> Sign out
    </button>
    {error && <p role="alert">{error}</p>}
  </div>;
}
