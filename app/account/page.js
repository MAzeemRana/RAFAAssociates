'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  useMember,
  useListings,
  matches,
  listingURL,
  kinds,
  readJSON,
} from '../../components/useCareer';
const views = ['Profile', 'Resume', 'Preferences', 'Messages', 'Notifications', 'Alerts', 'Settings'];
const fields = {
  profile: {
    name: 'Name',
    phone: 'Phone',
    city: 'City',
    summary: 'Professional summary',
    skills: 'Skills',
    experience: 'Work experience',
    education: 'Education',
  },
  preferences: {
    q: 'Preferred title or keyword',
    location: 'Preferred city',
    workplace: 'Work mode',
    kind: 'Opportunity type',
    pay: 'Minimum pay (PKR)',
    commute: 'Maximum commute (minutes)',
    relocation: 'Relocation preferences',
  },
};
function ResumeFile({ existing }) {
  const [available, setAvailable] = useState(existing);
  const [note, say] = useState('');
  const [busy, lock] = useState(false);
  async function update(file) {
    if (file && file.size > 2097152) return say('Choose a PDF up to 2 MB.');
    lock(true);
    try {
      await readJSON(
        '/api/resume',
        file
          ? { method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: file }
          : { method: 'DELETE' },
      );
      setAvailable(!!file);
      say(file ? 'Private resume saved.' : 'Resume removed.');
    } catch {
      say('Unable to update your resume. Try a valid PDF up to 2 MB.');
    } finally {
      lock(false);
    }
  }
  return (
    <div className="resume-file">
      <h3>Private PDF</h3>
      <p>This file is not shared with employers automatically.</p>
      <label>
        {available ? 'Replace' : 'Upload'} PDF (up to 2 MB)
        <input
          type="file"
          accept="application/pdf"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files[0];
            if (file) update(file);
            e.target.value = '';
          }}
        />
      </label>
      {available && (
        <div className="career-actions">
          <a href="/api/resume" download>
            Download resume
          </a>
          <button
            disabled={busy}
            onClick={() => {
              if (confirm('Remove your uploaded resume?')) update(null);
            }}
          >
            Remove file
          </button>
        </div>
      )}
      <p role="status">{note}</p>
    </div>
  );
}
function Account() {
  const params = useSearchParams();
  const view =
    views.find((label) => label.toLowerCase() === params.get('view'))?.toLowerCase() || 'profile';
  const { ready, user, records, get, save, error, loaded } = useMember();
  const { jobs } = useListings();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const profile = get('profile') || {};
  const searches = records.filter((r) => r.section === 'alert');
  const seen = get('seen') || '';
  const matchesNow = jobs.filter((j) => !get('hide', j.id) && searches.some((r) => matches(j, r.value)));
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setBusy(true);
    if (
      await save(
        view === 'messages' ? 'message' : view,
        'current',
        view === 'messages' ? data.message : data,
      )
    ) {
      if (view === 'messages') form.reset();
      setNote(view === 'messages' ? 'Message sent.' : 'Changes saved.');
    }
    setBusy(false);
  }
  if (!ready) return <p className="career-wrap">Loading…</p>;
  if (!user)
    return (
      <div className="career career-wrap career-empty">
        <h1>Your account</h1>
        <Link href="/login">Sign in to continue →</Link>
      </div>
    );
  return (
    <div className="career career-wrap career-body">
      <h1>My account</h1>
      <nav className="career-tabs">
        {views.map((t) => (
          <Link
            key={t}
            aria-current={view === t.toLowerCase() ? 'page' : undefined}
            href={'/account?view=' + t.toLowerCase()}
            onClick={() => setNote('')}
          >
            {t}
          </Link>
        ))}
      </nav>
      <p role="status">{error || note || (!loaded ? 'Loading your account…' : '')}</p>
      {loaded && (
        <section className="member-panel" key={view}>
          {['profile', 'preferences'].includes(view) && (
            <form onSubmit={submit}>
              <h2>{view === 'profile' ? 'Your profile' : 'Job preferences'}</h2>
              <p>
                {view === 'profile'
                  ? 'Your profile is private. It is not attached to applications automatically.'
                  : 'Your keyword, city, work mode and type help rank your home feed. Other preferences are private notes.'}
              </p>
              {Object.entries(fields[view]).map(([key, label]) => {
                const value = get(view)?.[key] ?? (key === 'name' ? user.fullName : '');
                const choices =
                  key === 'workplace'
                    ? { Remote: 'Remote', Hybrid: 'Hybrid', 'On-site': 'On-site' }
                    : key === 'kind'
                      ? kinds
                      : null;
                return (
                  <label key={key}>
                    {label}
                    {choices ? (
                      <select name={key} defaultValue={value}>
                        <option value="">Any</option>
                        {Object.entries(choices).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    ) : ['summary', 'skills', 'experience', 'education'].includes(key) ? (
                      <textarea name={key} maxLength={4000} defaultValue={value} />
                    ) : (
                      <input
                        name={key}
                        defaultValue={value}
                        type={['pay', 'commute'].includes(key) ? 'number' : 'text'}
                        min="0"
                        maxLength={150}
                      />
                    )}
                  </label>
                );
              })}
              <button className="career-primary" disabled={busy}>
                Save changes
              </button>
            </form>
          )}
          {view === 'resume' && (
            <>
              <ResumeFile existing={!!get('resume', 'file')} />
              <article className="resume-preview">
                <h2>{profile.name || user.fullName}</h2>
                <p>{[user.email, profile.city, profile.phone].filter(Boolean).join(' · ')}</p>
                {['summary', 'skills', 'experience', 'education'].map(
                  (k) =>
                    profile[k] && (
                      <section key={k}>
                        <h3>{fields.profile[k]}</h3>
                        <p className="career-copy">{profile[k]}</p>
                      </section>
                    ),
                )}
              </article>
              <div className="career-actions">
                <Link href="/account">Edit profile</Link>
                <button onClick={() => window.print()}>Print / Save PDF</button>
              </div>
            </>
          )}
          {view === 'messages' && (
            <>
              <h2>Messages</h2>
              <p>Private conversation with the CareerDNA team.</p>
              {records
                .filter((r) => ['reply', 'message'].includes(r.section))
                .reverse()
                .map((r) => (
                  <article className="thread" key={r.item}>
                    <strong>{r.section === 'reply' ? 'CareerDNA team' : 'You'}</strong> ·{' '}
                    {new Date(r.updated_at).toLocaleString()}
                    <p className="career-copy">{r.value.text}</p>
                  </article>
                ))}
              <form onSubmit={submit}>
                <label>
                  Message
                  <textarea name="message" required maxLength={2500} />
                </label>
                <button disabled={busy} className="career-primary">
                  Send message
                </button>
              </form>
            </>
          )}
          {view === 'notifications' && (
            <>
              <h2>Notifications</h2>
              <button onClick={() => save('seen', 'current', true)}>Mark as read</button>
              {records
                .filter((r) => r.section === 'reply')
                .map((r) => (
                  <p className="thread" key={r.item}>
                    <Link href="/account?view=messages">
                      {r.updated_at > seen ? 'New · ' : ''}Team reply ·{' '}
                      {new Date(r.updated_at).toLocaleDateString()}
                    </Link>
                  </p>
                ))}
              {records
                .filter((r) => r.section === 'track' && r.value.when)
                .map((r) => (
                  <p className="thread" key={r.item}>
                    <Link href="/saved?tab=Interviews">
                      Interview · {r.value.title} · {r.value.when.replace('T', ' ')} PKT
                    </Link>
                  </p>
                ))}
              {matchesNow.map((j) => (
                <p key={j.id} className="thread">
                  <Link href={listingURL(j)}>
                    {(!seen || (j.published || j.created_at || j.posted_at) > seen) && 'New · '}
                    {j.title} — {j.company}
                  </Link>
                </p>
              ))}
              {!matchesNow.length &&
                !records.some(
                  (r) => r.section === 'reply' || (r.section === 'track' && r.value.when),
                ) && (
                  <p>
                    No updates yet. <Link href="/jobs">Save a search to see matches.</Link>
                  </p>
                )}
            </>
          )}
          {view === 'alerts' && (
            <>
              <h2>Search alerts</h2>
              <p>In-app matches update when you open this page.</p>
              {!searches.length && <Link href="/jobs">Explore opportunities and save a search →</Link>}
              {searches.map((r) => (
                <div className="career-actions" key={r.item}>
                  <Link href={'/jobs?' + new URLSearchParams(r.value)}>
                    {Object.entries(r.value)
                      .map(([k, v]) => k + ': ' + v)
                      .join(' · ') || 'All opportunities'}
                  </Link>
                  <button onClick={() => save('alert', r.item, null)}>Remove</button>
                </div>
              ))}
              {searches.length > 0 && (
                <>
                  <h3>{matchesNow.length} matching opportunities</h3>
                  <button onClick={() => save('seen', 'current', true)}>Mark as read</button>
                  {matchesNow.map((j) => (
                    <p className="thread" key={j.id}>
                      <Link href={listingURL(j)}>
                        {(!seen || (j.published || j.created_at || j.posted_at) > seen) && 'New · '}
                        {j.title} — {j.company} →
                      </Link>
                    </p>
                  ))}
                </>
              )}
            </>
          )}
          {view === 'settings' && (
            <>
              <h2>Account settings</h2>
              <p>{user.email}</p>
              <p>
                <Link href="/reset-password">Reset password →</Link>
              </p>
              <p>
                <Link href="/account?view=alerts">Manage saved searches →</Link>
              </p>
              <p>
                <Link href="/saved?tab=Hidden">Manage hidden opportunities →</Link>
              </p>
              <button
                onClick={async () => {
                  if (
                    confirm('Remove saved career preferences?') &&
                    (await save('preferences', 'current', null))
                  )
                    setNote('Preferences cleared.');
                }}
              >
                Clear preferences
              </button>
            </>
          )}
        </section>
      )}
    </div>
  );
}
export default function Page() {
  return (
    <Suspense>
      <Account />
    </Suspense>
  );
}
