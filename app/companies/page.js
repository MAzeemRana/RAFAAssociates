'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useListings, useMember, readJSON } from '../../components/useCareer';
import { salaryLabel } from '../../components/data';
export default function Companies() {
  const { jobs, loading, partial } = useListings();
  const { user, save, error } = useMember();
  const [q, search] = useState('');
  const [reviews, set] = useState([]);
  const [notice, say] = useState('');
  useEffect(() => {
    readJSON('/api/reviews')
      .then(set)
      .catch(() => say('Reviews unavailable.'));
  }, []);
  const companies = [...new Set(jobs.map((j) => j.company))]
    .filter((c) => c.toLowerCase().includes(q.toLowerCase()))
    .sort();
  return (
    <div className="career career-wrap career-body">
      <h1>Explore companies</h1>
      <input
        type="search"
        aria-label="Company name"
        placeholder="Find an employer or university"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <p role="status">{error || notice}</p>
      {partial && <p>Some listings could not load.</p>}
      {loading
        ? 'Loading…'
        : !companies.length
          ? 'No matching organizations with current openings.'
          : companies.map((company) => {
              const roles = jobs.filter((j) => j.company === company);
              const feedback = reviews.filter((r) => r.company === company);
              return (
                <details className="member-panel" key={company}>
                  <summary>
                    {company} · {roles.length} open · {feedback.length} reviews
                  </summary>
                  <p>
                    <Link href={'/jobs?company=' + encodeURIComponent(company)}>
                      Browse opportunities →
                    </Link>
                  </p>
                  {roles
                    .filter((j) => j.salary_max && j.salary_min)
                    .map((j) => (
                      <p key={j.id}>
                        {j.title} · {salaryLabel(j)}
                      </p>
                    ))}
                  {feedback.map((r, i) => (
                    <p key={i}>
                      {r.rating}/5 · {r.review}
                    </p>
                  ))}
                  {user ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        if (
                          await save('review', company, {
                            rating: Number(form.rating.value),
                            text: form.review.value,
                          })
                        ) {
                          form.reset();
                          say('Review submitted for moderation.');
                        }
                      }}
                    >
                      <label>
                        Rating
                        <select name="rating">
                          {[5, 4, 3, 2, 1].map((r) => (
                            <option key={r}>{r}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Your experience
                        <textarea name="review" required maxLength={1200} />
                      </label>
                      <button>Submit for review</button>
                    </form>
                  ) : (
                    <Link href="/login">Sign in to review</Link>
                  )}
                </details>
              );
            })}
    </div>
  );
}
