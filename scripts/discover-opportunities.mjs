import { neon } from '@neondatabase/serverless';

const searches = [
  ['job', 'Pakistan latest vacancies apply official employer careers Pakistan'],
  ['job', 'Remote jobs open to applicants in Pakistan official employer apply'],
  ['scholarship', 'Scholarships open now for Pakistani undergraduate students official university apply deadline'],
  ['scholarship', 'Fully funded graduate scholarships open for Pakistani students official apply deadline'],
  ['other', 'Internships fellowships and training opportunities open to Pakistani applicants official apply deadline'],
];

const trackingKeys = new Set(['fbclid', 'gclid', 'msclkid', 'mc_cid', 'mc_eid']);

function cleanUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      const normalized = key.toLowerCase();
      if (normalized.startsWith('utm_') || trackingKeys.has(normalized)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return url.href.length <= 2048 ? url.href : null;
  } catch {
    return null;
  }
}

export function toCandidates(results, kind, searchQuery) {
  const unique = new Map();
  for (const result of results) {
    const url = cleanUrl(result?.url);
    const title = typeof result?.title === 'string' ? result.title.trim().slice(0, 240) : '';
    if (!url || !title || unique.has(url)) continue;
    unique.set(url, {
      kind,
      title,
      source_url: url,
      snippet: typeof result?.content === 'string' ? result.content.trim().slice(0, 500) : '',
      search_query: searchQuery,
    });
  }
  return [...unique.values()].slice(0, 8);
}

async function run() {
  const { DISCOVERY_DATABASE_URL, TAVILY_API_KEY } = process.env;
  if (!DISCOVERY_DATABASE_URL || !TAVILY_API_KEY) {
    throw new Error('Set DISCOVERY_DATABASE_URL and TAVILY_API_KEY in GitHub Actions secrets.');
  }

  const sql = neon(DISCOVERY_DATABASE_URL);
  let inserted = 0;
  let attempted = 0;

  for (const [kind, searchQuery] of searches) {
    const [reservation] = await sql`SELECT opportunity_ingest.reserve_search() AS allowed`;
    if (!reservation?.allowed) {
      console.log('Monthly search cap reached. Stopping before making another API request.');
      break;
    }

    attempted += 1;
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TAVILY_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: searchQuery,
        search_depth: 'basic',
        max_results: 8,
        time_range: kind === 'job' ? 'week' : 'month',
        auto_parameters: false,
        include_answer: false,
        include_raw_content: false,
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      throw new Error(`Tavily search failed with HTTP ${response.status}; no automatic retry was attempted.`);
    }

    const data = await response.json();
    if (!Array.isArray(data.results)) throw new Error('Tavily returned an unexpected result format.');

    const candidates = toCandidates(data.results, kind, searchQuery);
    if (!candidates.length) continue;

    const [result] = await sql`
      SELECT opportunity_ingest.submit_candidates(${JSON.stringify(candidates)}::jsonb) AS inserted
    `;
    inserted += Number(result?.inserted || 0);
    console.log(`Search ${attempted} (${kind}): ${result.inserted} new pending records.`);
  }

  console.log(`Completed: ${attempted} searches reserved; ${inserted} new opportunities awaiting admin review. Nothing was published.`);
}

if (import.meta.main) {
  run().catch((error) => {
    // Do not print connection strings, API credentials, or database payloads.
    const safeMessage = error instanceof Error && /^(Set DISCOVERY|Tavily search failed|Tavily returned)/.test(error.message)
      ? error.message
      : 'Discovery failed. Check the Neon role, database setup, and GitHub secrets.';
    console.error(safeMessage);
    process.exitCode = 1;
  });
}
