'use client';
import { Suspense, useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  MapPin,
  Bookmark,
  Share2,
  ArrowUpRight,
  ArrowLeft,
  ArrowDown,
  Bell,
  EyeOff,
  SlidersHorizontal,
  Building2,
} from 'lucide-react';
import { companyInitials, salaryLabel, relativeDate } from './data';
import { useSavedJobs } from './useSavedJobs';
import { kinds, useMember, useListings, listingURL, matches } from './useCareer';

const stages = ['Saved', 'Applied', 'Interviews', 'Archived', 'Hidden'];
const options = (values) =>
  [...new Set(values.filter(Boolean))].sort().map((value) => <option key={value}>{value}</option>);
function SearchBar({ filters, update, jobs }) {
  return (
    <form
      role="search"
      className="career-search"
      onSubmit={(event) => {
        event.preventDefault();
        update(Object.fromEntries(new FormData(event.currentTarget)), true);
      }}
    >
      <label>
        <Search />
        <input
          type="search"
          name="q"
          aria-label="Title, skill or company"
          list="career-terms"
          placeholder="Job title, skill or company"
          defaultValue={filters.q}
        />
      </label>
      <label>
        <MapPin />
        <input
          type="search"
          name="location"
          aria-label="City or remote"
          list="career-locations"
          placeholder="City or remote"
          defaultValue={filters.location}
        />
      </label>
      <datalist id="career-terms">
        {options(jobs.flatMap((j) => [j.title, j.company, j.category]))}
      </datalist>
      <datalist id="career-locations">{options(['Remote', ...jobs.map((j) => j.location)])}</datalist>
      <button>
        Search <ArrowUpRight size={19} />
      </button>
    </form>
  );
}
function Board({ home, tracker, settings = {} }) {
  const params = useSearchParams(),
    router = useRouter();
  const f = Object.fromEntries(params);
  const member = useMember(),
    saved = useSavedJobs();
  const { jobs, loading, partial } = useListings();
  const [notice, say] = useState('');
  const [limit, more] = useState(15);
  const detail = useRef(null);
  const grid = useRef(null);
  const scrollAfterSelection = useRef(null);
  const pref = member.get('preferences') || {};
  const tab = stages.includes(f.tab) ? f.tab : 'Saved';
  function stage(j) {
    return (
      member.get('track', j.id)?.stage ||
      (member.applied.some((a) => a.job_id === j.id) ? 'Applied' : '')
    );
  }
  const entries = [...jobs];
  if (tracker) {
    const history = [
      ...member.applied.map((a) => ({ ...a, id: a.job_id })),
      ...member.records.filter((r) => r.section === 'track').map((r) => ({ ...r.value, id: r.item })),
    ];
    for (const item of history)
      if (!entries.some((j) => j.id === item.id)) entries.push({ ...item, closed: true });
  }
  const results = entries.filter((j) => {
    const hidden = member.get('hide', j.id);
    if (tracker)
      return tab === 'Hidden'
        ? hidden
        : tab === 'Saved'
          ? saved.has(j.id) && !stage(j)
          : stage(j) === tab;
    return !hidden && matches(j, f);
  });
  const score = (j) =>
    [
      pref.q && matches(j, { q: pref.q }),
      pref.location && matches(j, { location: pref.location }),
      pref.workplace && pref.workplace === j.workplace,
      pref.kind && pref.kind === j.kind,
    ].filter(Boolean).length;
  const sort = f.sort || (home && member.user ? 'match' : 'new');
  if (sort === 'match') results.sort((a, b) => score(b) - score(a));
  if (sort === 'deadline')
    results.sort((a, b) => (a.closes || '9999').localeCompare(b.closes || '9999'));
  const selected = results.find((j) => j.id === f.selected);
  const job = selected || results[0];
  useEffect(() => {
    if (!scrollAfterSelection.current || scrollAfterSelection.current.id !== f.selected) return;
    scrollAfterSelection.current = null;
    grid.current?.scrollIntoView({ block: 'start' });
  }, [f.selected]);
  function update(change, search = false) {
    const next = new URLSearchParams(params);
    next.delete('selected');
    for (const [key, value] of Object.entries(change))
      if (value) next.set(key, value);
      else next.delete(key);
    const path = tracker ? '/saved' : home && !search ? '/' : '/jobs';
    router.push(path + (next.size ? '?' + next : ''), { scroll: search });
    say('');
    more(15);
  }
  const filters = { ...f };
  delete filters.selected;
  delete filters.sort;
  const alertKey = new URLSearchParams(filters).toString() || 'all';
  const subscribed = member.get('alert', alertKey);
  async function toggle(j) {
    const status = await saved.toggle(j.id);
    say(
      {
        saved: 'Saved to My jobs.',
        removed: 'Removed from saved jobs.',
        error: 'Could not save. Try again.',
      }[status] || '',
    );
  }
  async function share() {
    const url = location.origin + listingURL(job);
    try {
      await navigator.clipboard.writeText(url);
      say('Link copied.');
    } catch {
      say(url);
    }
  }
  function select(j) {
    if (j.id === f.selected) return;
    const next = new URLSearchParams(params);
    next.set('selected', j.id);
    if (matchMedia('(max-width: 780px)').matches)
      scrollAfterSelection.current = { id: j.id };
    else detail.current?.scrollTo(0, 0);
    router.push((tracker ? '/saved' : home ? '/' : '/jobs') + '?' + next, { scroll: false });
  }
  const search = (
    <SearchBar key={JSON.stringify([f.q, f.location])} jobs={jobs} filters={f} update={update} />
  );
  return (
    <div className="career">
      {home && (
        <section className="career-hero">
          <div className="career-wrap">
            <div className="career-intro">
              {settings.hero_eyebrow && settings.hero_eyebrow !== 'Your next chapter starts here' && (
                <p>{settings.hero_eyebrow}</p>
              )}
              <h1>
                {settings.hero_heading &&
                !settings.hero_heading.startsWith('Find the role that fits') ? (
                  settings.hero_heading
                ) : (
                  <>
                    Your next move,
                    <br />
                    <em>made easier.</em>
                  </>
                )}
              </h1>
              <p>
                {settings.hero_copy && !settings.hero_copy.startsWith('Search every opening')
                  ? settings.hero_copy
                  : 'Find jobs, internships and scholarships across Pakistan and beyond.'}
              </p>
              <a className="career-browse" href="#opportunity-feed">
                Browse opportunities <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
            <img src="/professions.webp" alt="" width="1050" height="700" fetchPriority="high" />
            {search}
          </div>
        </section>
      )}
      <div className="career-wrap career-body" id={home ? 'opportunity-feed' : undefined}>
        {tracker ? (
          <>
            <h1>My jobs</h1>
            <div className="career-tabs">
              {stages.map((t) => (
                <button key={t} aria-pressed={tab === t} onClick={() => update({ tab: t })}>
                  {t}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            {home && member.loaded && member.user && (
              <div className="career-actions">
                <Link href="/account?view=preferences">
                  {pref.q || pref.location ? 'Edit job preferences' : 'Personalize your feed'}
                </Link>
                <Link href="/account?view=resume">My resume →</Link>
              </div>
            )}
            {!home && (
              <>
                <h1>
                  {f.kind === 'scholarship'
                      ? 'Scholarships'
                      : f.kind === 'other'
                        ? 'Other opportunities'
                        : 'Explore opportunities'}
                </h1>
                {search}
              </>
            )}
            <div className="career-tabs">
              {Object.entries({ '': 'All', ...kinds }).map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={(f.kind || '') === key}
                  onClick={() => update({ kind: key })}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="career-filters">
              <SlidersHorizontal size={18} />
              {Object.entries({
                category: 'Profession',
                workplace: 'Work mode',
                employment_type: 'Job type',
                company: 'Company',
              }).map(([key, label]) => (
                <select
                  key={key}
                  aria-label={label}
                  value={f[key] || ''}
                  onChange={(e) => update({ [key]: e.target.value })}
                >
                  <option value="">{label}</option>
                  {options([...jobs.map((j) => j[key]), f[key]])}
                </select>
              ))}
              <select
                aria-label="Date posted"
                value={f.days || ''}
                onChange={(e) => update({ days: e.target.value })}
              >
                <option value="">Date posted</option>
                {[1, 3, 7, 30].map((d) => (
                  <option key={d} value={d}>
                    Last {d} day{d > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
              <button aria-pressed={!!f.pay} onClick={() => update({ pay: f.pay ? '' : '1' })}>
                Salary listed
              </button>
              <select
                aria-label="Minimum salary in PKR"
                value={f.minimum || ''}
                onChange={(e) => update({ minimum: e.target.value })}
              >
                <option value="">Minimum pay</option>
                {[30000, 50000, 100000, 150000, 200000].map((n) => (
                  <option key={n} value={n}>
                    PKR {n.toLocaleString('en-US')}+
                  </option>
                ))}
              </select>
              <button aria-pressed={!!f.direct} onClick={() => update({ direct: f.direct ? '' : '1' })}>
                Apply here
              </button>
              {Object.keys(filters).length > 0 && <Link href="/jobs">Clear filters</Link>}
            </div>
          </>
        )}
        <div className="career-heading">
          <h2>
            {tracker ? tab : home && member.user ? 'For you' : 'Latest opportunities'}
            {!loading && ' · ' + results.length}
          </h2>
          {!tracker && (
            <>
              <select aria-label="Sort" value={sort} onChange={(e) => update({ sort: e.target.value })}>
                <option value="new">Newest first</option>
                <option value="deadline">Closing soon</option>
                {member.user && <option value="match">Best match</option>}
              </select>
              {member.user && (
                <button
                  disabled={alertKey.length > 300}
                  onClick={async () => {
                    if (await member.save('alert', alertKey, subscribed ? null : filters))
                      say(subscribed ? 'Alert removed.' : 'Search saved. See new matches in Alerts.');
                  }}
                >
                  <Bell size={16} />
                  {subscribed ? 'Remove alert' : 'Save search'}
                </button>
              )}
            </>
          )}
        </div>
        {partial && (
          <p className="career-note">
            Some listings could not load. <button onClick={() => location.reload()}>Retry</button>
          </p>
        )}
        <p role="status" className="career-status">
          {member.error || notice}
        </p>
        {f.selected && !selected && !loading && (
          <p>
            This listing is no longer in these results.{' '}
            <button onClick={() => update({})}>Dismiss</button>
          </p>
        )}
        {loading || !member.ready ? (
          <div className="listing-placeholder" role="status">Loading opportunities…</div>
        ) : !job ? (
          <div className="career-empty">
            <Search />
            <h3>
              {tracker
                ? 'Nothing in ' + tab.toLowerCase() + ' yet.'
                : Object.keys(filters).length
                  ? 'No matching opportunities'
                  : 'No openings available right now'}
            </h3>
            <Link href={tracker || Object.keys(filters).length ? '/jobs' : '/career-path'}>
              {tracker
                ? 'Explore opportunities'
                : Object.keys(filters).length
                  ? 'Show all opportunities'
                  : 'Explore career paths'}{' '}
              →
            </Link>
          </div>
        ) : (
          <div ref={grid} className={'career-grid ' + (selected ? 'has-selection' : '')}>
            <div className="career-list">
              {results.slice(0, Math.max(limit, results.indexOf(job) + 1)).map((j) => (
                <article key={j.id} className={j.id === job.id ? 'chosen' : ''}>
                  <button
                    className="career-card"
                    aria-pressed={j.id === job.id}
                    onClick={() => select(j)}
                  >
                    <span className="career-mark">{companyInitials(j.company)}</span>
                    <span>
                      <small>{j.closed ? 'Listing closed' : j.company}</small>
                      <strong>{j.title}</strong>
                      <span>{[j.location, j.workplace].filter(Boolean).join(' · ')}</span>
                      <small>
                        {[
                          j.employment_type || kinds[j.kind],
                          j.salary_max && salaryLabel(j),
                          j.rolling ? 'Rolling' : j.closes ? 'Until ' + j.closes : relativeDate(j.posted_at),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </span>
                  </button>
                  {member.user && !j.closed && (
                    <button
                      className="career-bookmark"
                      disabled={saved.busy}
                      aria-pressed={saved.has(j.id)}
                      aria-label={'Save ' + j.title}
                      onClick={() => toggle(j)}
                    >
                      <Bookmark size={20} fill={saved.has(j.id) ? 'currentColor' : 'none'} />
                    </button>
                  )}
                </article>
              ))}
              {results.length > limit && <button onClick={() => more(limit + 15)}>Show more</button>}
            </div>
            <article className="career-detail" ref={detail}>
              <button
                className="career-back"
                onClick={() => {
                  scrollAfterSelection.current = { id: undefined };
                  update({});
                }}
              >
                <ArrowLeft size={18} /> Results
              </button>
              <small>{job.category}</small>
              <h2>{job.title}</h2>
              <p>
                <Building2 size={17} /> {job.company} · {job.location || 'Listing closed'}
              </p>
              {!job.closed && (
                <>
                  <div className="career-actions">
                    {job.apply_url ? (
                      <a
                        className="career-primary"
                        href={job.apply_url}
                      >
                        Apply on provider site <ArrowUpRight size={18} />
                      </a>
                    ) : (
                      <Link className="career-primary" href={'/jobs/' + encodeURIComponent(job.id)}>
                        View & apply →
                      </Link>
                    )}
                    {member.user && (
                      <button disabled={saved.busy} onClick={() => toggle(job)}>
                        <Bookmark size={17} />
                        {saved.has(job.id) ? 'Saved' : 'Save'}
                      </button>
                    )}
                    <button onClick={share}>
                      <Share2 size={17} /> Share
                    </button>
                  </div>
                  {job.apply_url && (
                    <p>
                      Opens {new URL(job.apply_url).hostname}
                      {job.rolling ? ' · Rolling applications' : job.closes ? ' · Apply by ' + job.closes : ' · No fixed deadline listed'}
                    </p>
                  )}
                  <div className="career-meta">
                    {[
                      job.workplace,
                      job.employment_type,
                      job.salary_max && salaryLabel(job),
                      relativeDate(job.posted_at),
                    ]
                      .filter(Boolean)
                      .map((v) => (
                        <span key={v}>{v}</span>
                      ))}
                  </div>
                  {job.description && (
                    <>
                      <h3>Overview</h3>
                      <p className="career-copy">{job.description}</p>
                    </>
                  )}
                  {job.eligibility && (
                    <>
                      <h3>Eligibility</h3>
                      <p>{job.eligibility}</p>
                    </>
                  )}
                  {!!job.requirements?.length && (
                    <>
                      <h3>Requirements</h3>
                      <ul>
                        {job.requirements.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {!job.description && job.apply_url && (
                    <p>Check the provider’s page for requirements and application instructions.</p>
                  )}
                </>
              )}
              {member.user && stage(job) === 'Interviews' && (
                <form
                  key={job.id}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      await member.save('track', job.id, {
                        stage: 'Interviews',
                        title: job.title,
                        company: job.company,
                        when: e.currentTarget.when.value,
                      })
                    )
                      say('Interview date saved.');
                  }}
                >
                  <label>
                    Interview (Pakistan time){' '}
                    <input
                      name="when"
                      type="datetime-local"
                      required
                      defaultValue={member.get('track', job.id)?.when}
                    />
                  </label>
                  <button>Save date</button>
                </form>
              )}
              {member.user && (
                <div className="career-actions">
                  <label>
                    Track stage{' '}
                    <select
                      value={stage(job)}
                      onChange={(e) =>
                        member.save(
                          'track',
                          job.id,
                          e.target.value
                            ? { stage: e.target.value, title: job.title, company: job.company }
                            : null,
                        )
                      }
                    >
                      <option value="">
                        {member.applied.some((a) => a.job_id === job.id)
                          ? 'Return to applied'
                          : 'Not tracked'}
                      </option>
                      {stages.slice(1, 4).map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <button onClick={() => member.save('hide', job.id, !member.get('hide', job.id))}>
                    <EyeOff size={16} />
                    {member.get('hide', job.id) ? 'Unhide' : 'Not interested'}
                  </button>
                </div>
              )}
            </article>
          </div>
        )}
      </div>
    </div>
  );
}
export default function Explorer(props) {
  return (
    <Suspense fallback={<p className="career-wrap career-body">Loading…</p>}>
      <Board {...props} />
    </Suspense>
  );
}
