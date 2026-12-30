import { neon } from '@neondatabase/serverless';

const queries = [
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

async function run() {
  const { DISCOVERY_DATABASE_URL, TAVILY_API_KEY } = process.env;
  if (!DISCOVERY_DATABASE_URL || !TAVILY_API_KEY) {
    throw new Error('Set DISCOVERY_DATABASE_URL and TAVILY_API_KEY before running discovery.');
  }
  const sql = neon(DISCOVERY_DATABASE_URL);
  let imported = 0;
  let attempted = 0;
  for (const [kind, query] of queries) {
    const [usage] = await sql`SELECT opportunity_ingest.reserve_search() AS allowed`;
    if (!usage?.allowed) {
      console.log('Monthly search cap reached. Stopping without more API calls.');
      break;
    }
    attempted++;
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { Authorization: `Bearer ${TAVILY_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        search_depth: 'basic',
        max_results: 8,
        time_range: kind === 'job' ? 'week' : 'month',
        auto_parameters: false,
        include_answer: false,
        include_raw_content: false,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`Tavily search failed (HTTP ${response.status}). No automatic retry.`);
    const data = await response.json();
    if (!Array.isArray(data.results)) throw new Error('Tavily returned an unexpected result format.');
    const candidates = toCandidates(data.results, kind, query);
    if (!candidates.length) continue;
    const [result] = await sql`SELECT opportunity_ingest.submit_candidates(${JSON.stringify(candidates)}::jsonb) AS inserted`;
    imported += result.inserted;
    console.log(`Search ${attempted} (${kind}): ${result.inserted} new leads.`);
  }
  console.log(`Finished: ${attempted} searches reserved; ${imported} new leads for review. Nothing published.`);
}

if (import.meta.main) {
  try {
    await run();
  } catch (error) {
    // Do not print database/server payloads, headers or credentials in CI logs.
    console.error(error instanceof Error && /^(Set DISCOVERY|Tavily )/.test(error.message)
      ? error.message
      : 'Discovery failed. Check the Neon connection, inbox SQL, and collector role permissions.');
    process.exitCode = 1;
  }
}
