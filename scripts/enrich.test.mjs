import assert from 'node:assert/strict';
import test from 'node:test';
import { prepare } from './enrich.mjs';
const url = 'https://example.edu.pk/jobs/42';
const page = `# Research Fellow
University: Example University
Location: Lahore
Field: Mathematics
Description: Support visiting researchers and coordinate postgraduate seminars.
Eligibility: Graduate degree in mathematics
Deadline: 31 January 2027
[Apply now](https://jobs.lever.co/example/42)`;
const check = (s, u = url) => prepare(u, s, Date.parse('2027-01-02'));
test('official and scholarship previews retain source facts', () => {
  for (const p of [page, page.replace('Research Fellow', 'Graduate Scholarship')]) {
    const d = check(p);
    assert.equal(d.reason, undefined);
    assert.equal(d.closes, '2027-01-31');
    assert.equal(d.apply_url, 'https://jobs.lever.co/example/42');
    assert.equal(d.work_mode, null);
  }
});
test('rolling must be explicit', () => {
  const d = check(page.replace('31 January 2027', 'Open until filled'));
  assert.ok(d.rolling && !d.reason && !d.closes);
});
test('reject weak, ambiguous, expired and blocked sources', () => {
  for (const d of [
    check(null),
    check(page, 'https://pk.indeed.com/jobs/42'),
    check(page.replace('Eligibility', 'Other')),
    check(page.replace('jobs.lever.co', 'unknown.com')),
    ...['01/02/2027', '2026-12-31', '31 February 2027', '2027-01-01', ''].map((x) =>
      check(page.replace('31 January 2027', x)),
    ),
  ])
    assert.ok(d.reason);
});
import { jobSchema } from './job-schema.mjs';
test('provider structured fields supplement markdown without inventing dates', () => {
  const tag =
    '<script type="application/ld+json">' +
    JSON.stringify({
      '@type': 'JobPosting',
      title: 'Fellow',
      hiringOrganization: { name: 'University' },
      jobLocation: { address: { addressLocality: 'Lahore' } },
      occupationalCategory: 'Education',
      description: '<p>Help the department deliver workshops for graduate students.</p>',
      qualifications: 'Graduate degree in mathematics',
      validThrough: '2027-03-31',
    }) +
    '</script>';
  const d = check(
    jobSchema(tag) + '\n[Apply now](/example/42/apply)',
    'https://jobs.lever.co/example/42',
  );
  assert.equal(d.reason, undefined);
  assert.equal(d.employer, 'University');
  assert.equal(jobSchema(tag + tag), '');
});
