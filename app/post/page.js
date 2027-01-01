'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '../../components/AuthProvider';
import { readJSON } from '../../components/useCareer';

export default function Post() {
  const { user, ready } = useAuth();
  const [busy, setBusy] = useState(false),
    [message, say] = useState('');
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      await readJSON('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      form.reset();
      say('Sent for review. Only approved listings will be published.');
    } catch (e) {
      say(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="career career-wrap career-body">
      <h1>Post an opportunity</h1>
      <p>Share a role or scholarship with the editorial team for approval.</p>
      {ready && !user ? (
        <Link href="/login">Sign in to submit →</Link>
      ) : (
        user && (
          <form className="member-panel" onSubmit={submit}>
            <label>
              Type
              <select name="kind">
                <option value="job">Job</option>
                <option value="scholarship">Scholarship</option>
                <option value="other">Internship or other opportunity</option>
              </select>
            </label>
            <label>
              Title
              <input name="title" required maxLength={200} />
            </label>
            <label>
              Organization
              <input name="employer" required maxLength={150} />
            </label>
            <label>
              Location
              <input name="place" required maxLength={120} />
            </label>
            <label>
              Official application URL
              <input type="url" name="url" required placeholder="https://" maxLength={2048} />
            </label>
            <label>
              Eligibility and deadline
              <textarea name="details" required maxLength={500} />
            </label>
            <button className="career-primary" disabled={busy}>
              Submit for review
            </button>
            <p role="status">{message}</p>
          </form>
        )
      )}
    </div>
  );
}
