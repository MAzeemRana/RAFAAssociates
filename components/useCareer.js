'use client';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthProvider';

export async function readJSON(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Service unavailable');
  return result;
}
export function storeItem(section, item, value, owner) {
  return readJSON('/api/workspace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ section, item, value, owner }),
  });
}
export function useMember() {
  const { user, ready } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let current = true;
    if (!user) setData(null);
    setError('');
    if (user)
      readJSON('/api/workspace')
        .then((result) => {
          if (current) setData({ ...result, owner: user.id });
        })
        .catch((e) => {
          if (current) setError(e.message);
        });
    return () => {
      current = false;
    };
  }, [user, revision]);
  const account = data?.owner === user?.id ? data : null;
  const records = account?.records || [];
  const get = (section, item = 'current') =>
    records.find((r) => r.section === section && r.item === item)?.value;
  const save = useCallback(async (section, item, value) => {
    setError('');
    try {
      await storeItem(section, item, value);
      refresh((v) => v + 1);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }, []);
  return {
    records,
    get,
    save,
    user,
    ready,
    error,
    applied: account?.applied || [],
    loaded: ready && (!user || !!account),
  };
}
async function allJobs() {
  const jobs = [];
  for (let offset = 0; ; offset += 200) {
    const page = await readJSON('/api/jobs?limit=200&offset=' + offset);
    jobs.push(...page.jobs);
    if (!page.hasMore) return { jobs };
  }
}
export function useListings() {
  const [state, setState] = useState({ jobs: [], loading: true });
  useEffect(() => {
    let current = true;
    Promise.allSettled([allJobs(), readJSON('/api/opportunities')]).then(([local, imports]) => {
      if (!current) return;
      const internal = (local.value?.jobs || []).map((j) => ({
        ...j,
        kind: /\bintern(ship)?s?\b/i.test(j.employment_type + ' ' + j.title) ? 'internship' : 'job',
      }));
      const external = (imports.value || []).map((j) => ({
        ...j,
        id: 'ext:' + j.id,
        company: j.employer,
        location: j.place,
        category: j.profession,
        posted_at: j.published?.slice(0, 10),
        kind: j.kind === 'other' && /\bintern(ship)?s?\b/i.test(j.title) ? 'internship' : j.kind,
      }));
      setState({
        jobs: [...internal, ...external].sort((a, b) =>
          String(b.posted_at).localeCompare(String(a.posted_at)),
        ),
        loading: false,
        partial: local.status === 'rejected' || imports.status === 'rejected',
      });
    });
    return () => {
      current = false;
    };
  }, []);
  return state;
}
export const kinds = {
  job: 'Jobs',
  scholarship: 'Scholarships',
  internship: 'Internships',
  other: 'Other opportunities',
};
export function matches(job, f) {
  const text = [job.title, job.company, job.category, job.kind, ...(job.tags || [])]
    .join(' ')
    .toLowerCase();
  return (
    (f.q || '')
      .toLowerCase()
      .split(/\s+/)
      .every((term) => text.includes(term)) &&
    [job.location, job.workplace]
      .join(' ')
      .toLowerCase()
      .includes((f.location || '').toLowerCase()) &&
    ['category', 'workplace', 'kind', 'company', 'employment_type'].every(
      (key) => !f[key] || job[key] === f[key],
    ) &&
    (!f.days || Date.parse(job.posted_at) >= Date.now() - Number(f.days) * 86400000) &&
    (!f.minimum || (job.currency === 'PKR' && Number(job.salary_max) >= Number(f.minimum))) &&
    (!f.pay || Number(job.salary_max) > 0) &&
    (!f.direct || !job.apply_url)
  );
}
export function listingURL(job) {
  return '/jobs?selected=' + encodeURIComponent(job.id);
}
