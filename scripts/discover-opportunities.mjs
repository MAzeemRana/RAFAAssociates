import { neon } from '@neondatabase/serverless';

const queries = [
  ['job', 'Pakistan latest vacancies apply official employer careers Pakistan'],
  ['job', 'Remote jobs open to applicants in Pakistan official employer apply'],
  [
    'scholarship',
    'Scholarships open now for Pakistani undergraduate students official university apply deadline',
  ],
  [
    'scholarship',
    'Fully funded graduate scholarships open for Pakistani students official apply deadline',
  ],
  [
    'other',
    'Internships fellowships and training opportunities open to Pakistani applicants official apply deadline',
  ],
];

// Prefer primary sources; keep rotating profession queries broad enough to find employers.
export function sourceFilter(kind, query) {
  if (kind === 'scholarship')
    return {
      include_domains: [
        'edu.pk',
        'hec.gov.pk',
        'usefp.org',
        'daad.de',
        'chevening.org',
        'ac.uk',
        'edu',
        'erasmus-plus.ec.europa.eu',
      ],
    };
  if (kind === 'other')
    return {
      include_domains: [
        'edu.pk',
        'gov.pk',
        'unicef.org',
        'undp.org',
        'un.org',
        'worldbank.org',
        'edu',
        'ac.uk',
      ],
    };
  if (/government|provincial/.test(query))
    return { include_domains: ['gov.pk', 'gop.pk', 'gos.pk', 'gob.pk'] };
  if (/remote|official employer/i.test(query))
    return {
      include_domains: [
        'jobs.lever.co',
        'greenhouse.io',
        'jobs.ashbyhq.com',
        'myworkdayjobs.com',
        'apply.workable.com',
        'jobs.smartrecruiters.com',
        'careers.un.org',
      ],
    };
  return {
    exclude_domains: [
      'facebook.com',
      'instagram.com',
      'linkedin.com',
      'youtube.com',
      'x.com',
      'indeed.com',
      'jobz.pk',
      'jobs.com.pk',
      'rozee.pk',
      'glassdoor.com',
      'getpakjob.com',
      'inpkstore.com',
      'jobleads.com',
      'tiktok.com',
      'threads.com',
    ],
  };
}
const trackingKeys = new Set(['fbclid', 'gclid', 'msclkid', 'mc_cid', 'mc_eid']);

function cleanUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (url.hash === '#') url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (key.toLowerCase().startsWith('utm_') || trackingKeys.has(key.toLowerCase())) {
        url.searchParams.delete(key);
      }
    }
    url.searchParams.sort();
    return url.href.length <= 2048 ? url.href : null;
  } catch {
    return null;
  }
}

export function toCandidates(results, kind, query) {
  const unique = new Map();
  for (const result of results) {
    const url = cleanUrl(result?.url);
    const title = typeof result?.title === 'string' ? result.title.trim().slice(0, 240) : '';
    if (!url || !title || unique.has(url)) continue;
    unique.set(url, {
      kind,
      title,
      source_url: url,
      snippet: typeof result.content === 'string' ? result.content.trim().slice(0, 500) : '',
      search_query: query,
    });
  }
  return [...unique.values()].slice(0, 8);
}

export async function run(env = process.env, kinds = ['job', 'scholarship', 'other']) {
  const fields =
    'medicine nursing|engineering construction|teaching research|banking finance|software IT|agriculture veterinary|marketing sales|drivers logistics|electricians technicians|legal HR|design media|hospitality tourism|NGO development|manufacturing labour|retail customer support|administration accounting|security police|pharmacy laboratory|energy mining|architecture surveying|telecom networking|social work|food processing|aviation maritime'.split(
      '|',
    );
  const offset = Math.floor((Date.now() + 18000000) / 86400000) * 11;
  const daily = [
    ...queries,
    ['job', 'Pakistan government vacancies latest official apply'],
    ['job', 'Pakistan provincial public service commission vacancies latest'],
    ['job', 'international remote hiring Pakistan apply now'],
    ...Array.from({ length: 11 }, (_, i) => [
      'job',
      fields[(offset + i) % fields.length] + ' jobs Pakistan latest vacancy apply employer careers',
    ]),
  ];
  const { DISCOVERY_DATABASE_URL, TAVILY_API_KEY } = env;
  if (!DISCOVERY_DATABASE_URL || !TAVILY_API_KEY) {
    throw new Error('Set DISCOVERY_DATABASE_URL and TAVILY_API_KEY before running discovery.');
  }
  const sql = neon(DISCOVERY_DATABASE_URL);
  let imported = 0;
  let attempted = 0;
  const selected = daily.filter(([kind]) => kinds.includes(kind));
  let failures = 0;
  for (let start = 0; start < selected.length; start += 4) {
    const group = selected.slice(start, start + 4);
    const reservations = await sql.transaction(
      group.map(() => sql`SELECT opportunity_ingest.reserve_search() AS allowed`),
    );
    const batch = group.filter((_, i) => reservations[i][0].allowed);
    if (!batch.length) break;
    attempted += batch.length;
    const results = await Promise.allSettled(
      batch.map(async ([kind, query]) => {
        const response = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          headers: { Authorization: `Bearer ${TAVILY_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query,
            ...sourceFilter(kind, query),
            search_depth: 'basic',
            max_results: 8,
            time_range: 'month',
            auto_parameters: false,
            include_answer: false,
            include_raw_content: false,
          }),
          signal: AbortSignal.timeout(20_000),
        });
        if (!response.ok)
          throw new Error(`Tavily search failed (HTTP ${response.status}). No automatic retry.`);
        const data = await response.json();
        if (!Array.isArray(data.results))
          throw new Error('Tavily returned an unexpected result format.');
        return toCandidates(data.results, kind, query);
      }),
    );
    failures += results.filter((r) => r.status === 'rejected').length;
    const candidates = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
    for (let i = 0; i < candidates.length; i += 20) {
      const [result] =
        await sql`SELECT opportunity_ingest.submit_candidates(${JSON.stringify(candidates.slice(i, i + 20))}::jsonb) AS inserted`;
      imported += result.inserted;
    }
  }
  if (!attempted) return 'Monthly search limit reached';
  if (failures === attempted) throw Error('Tavily searches failed. Check key and quota.');
  return `Finished: ${attempted} searches reserved; ${failures} failed; ${imported} new leads for review. Nothing published.`;
}

if (import.meta.main) {
  try {
    console.log(await run());
  } catch (error) {
    // Do not print database/server payloads, headers or credentials in CI logs.
    console.error(
      error instanceof Error && /^(Set DISCOVERY|Tavily )/.test(error.message)
        ? error.message
        : 'Discovery failed. Check the Neon connection, inbox SQL, and collector role permissions.',
    );
    process.exitCode = 1;
  }
}
