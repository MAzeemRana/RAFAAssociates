import { loadSchema } from './job-schema.mjs';
import { neon } from '@neondatabase/serverless';

const board =
  /(^|\.)(getpakjob|inpkstore|jobleads|topjobs|skillzdunya|careersoz|jobsalerts|pakjobalert|jobspik|pakjobs24|threads|x|indeed|linkedin|facebook|instagram|rozee|mustakbil|glassdoor|jobz|youtube|brightspyre|scholarshipportal|opportunitiescircle|opportunitydesk|proscholarships|pinterest|twitter|tiktok|jobsalert|paperpk|careerjet|ziprecruiter|jooble)\./i;
const ats =
  /(^|\.)(greenhouse\.io|lever\.co|myworkdayjobs\.com|ashbyhq\.com|smartrecruiters\.com|workable\.com|icims\.com|successfactors\.com)$/i;
function safe(raw, base) {
  const u = URL.parse(raw, base);
  if (
    !u ||
    u.protocol !== 'https:' ||
    u.username ||
    u.password ||
    u.port ||
    u.href.length > 2048 ||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) ||
    /\.(local|internal|localhost)$/.test(u.hostname) ||
    board.test(u.hostname)
  )
    return null;
  u.hash = '';
  for (const k of [...u.searchParams.keys()])
    if (/^(utm_|fbclid|gclid)/i.test(k)) u.searchParams.delete(k);
  return u;
}
function dateOnly(value) {
  const m = value.match(
    /^(\d{4}-\d\d-\d\d|\d{1,2}\s+[a-z]{3,9},?\s+\d{4}|[a-z]{3,9}\s+\d{1,2},?\s+\d{4})[. ]*$/i,
  );
  if (!m) return null;
  const t = Date.parse(m[1] + ' 00:00 UTC');
  if (!Number.isFinite(t)) return null;
  const iso = new Date(t).toISOString().slice(0, 10);
  if (m[1].includes('-')) return iso === m[1] ? iso : null;
  const month = m[1].match(/[a-z]+/i)[0].toLowerCase();
  const name = new Date(t).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }).toLowerCase();
  return [name, name.slice(0, 3)].includes(month) &&
    Number(iso.slice(-2)) === Number(m[1].match(/\b\d{1,2}\b/)[0])
    ? iso
    : null;
}
export function prepare(url, raw, now = Date.now(), provider) {
  const source = safe(url);
  if (!source || (source.pathname === '/' && !source.search))
    return { reason: 'Not a direct provider listing' };
  if (!raw?.trim()) return { reason: 'Source unavailable', retry: true };
  const text = raw.slice(0, 90000).replace(/\0/g, '');
  const lines = text
    .replace(/^\s*\|\s*([^|\n]+)\|\s*([^|\n]+)\|\s*$/gm, '$1: $2')
    .replace(/^\s*[-+>]\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_#|]+/g, ' ')
    .split(/\n/)
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter(Boolean);
  const values = (label) =>
    lines.flatMap((s, i) => {
      const match = s.match(new RegExp('^(?:' + label + ')(?:\\s*[:–-]\\s*|$)(.*)$', 'i'));
      return match ? [match[1] || lines[i + 1] || ''] : [];
    });
  const field = (label) => values(label)[0];
  const section = (label) => {
    const start = lines.findIndex((line) =>
      new RegExp('^(?:' + label + ')(?:\\s*[:–-]|$)', 'i').test(line),
    );
    if (start < 0) return;
    const content = [];
    const first = lines[start].replace(new RegExp('^(?:' + label + ')\\s*[:–-]?\\s*', 'i'), '');
    if (first) content.push(first);
    for (const line of lines.slice(start + 1, start + 7)) {
      if (
        /^(?:[a-z ]{2,35}:|requirements|qualifications|eligibility|how to apply|responsibilities|apply|benefits|location|deadline|about us|share|related jobs|job description|description|overview|skills|closing date|additional information)(?:\s|$)|^[a-z ]{2,35}:/i.test(
          line,
        )
      )
        break;
      content.push(line);
    }
    return content.join('\n');
  };
  const title =
    field('job title|position title|position|scholarship name|program name|title') ||
    text.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const employer = field(
    'company|employer|organization|organisation|university|institution|offered by|funded by|department name',
  );
  const place = field(
    'job location|location|based in|host country|country|eligible countries|duty station',
  );
  const profession = field(
    'field of study|fields of study|field|profession|discipline|category|department|job category|job function|job family|subject area',
  );
  const summary = section(
    'description|job description|about the role|about the program|overview|responsibilities|job summary|summary|program overview|about the scholarship',
  );
  const eligibility = section(
    'eligibility|who can apply|eligibility criteria|qualifications|requirements|minimum qualifications|required qualifications|selection criteria|minimum requirements|essential qualifications|education and experience|candidate profile|what you bring|what we are looking for',
  );
  const dates = [
    ...new Set(
      [
        ...values(
          'deadline|application deadline|closing date|apply by|last date(?: to apply)?|applications close|valid through',
        ),
        ...text.matchAll(
          /\b(?:applications? (?:close[sd]?|must be submitted)|apply) (?:on |by |before )?(\d{4}-\d\d-\d\d|\d{1,2} [A-Za-z]{3,9} \d{4}|[A-Za-z]{3,9} \d{1,2},? \d{4})(?=[.\n]|$)/gi,
        ).map((match) => match[1]),
      ].map((value) => dateOnly(value) ?? value),
    ),
  ];
  const rolling =
    /\b(open until filled|rolling applications|applications (?:are )?accepted on a rolling basis|rolling deadline)\b/i.test(
      text,
    );
  const closes = dates.length === 1 ? dateOnly(dates[0]) : null;
  const openWithoutDeadline = provider?.openWithoutDeadline === true && !rolling && dates.length === 0
    && !/\b(?:deadline|closing date|apply by|apply before|applications close|applications must be submitted)\b/i.test(text);
  const links = [
    ...text.matchAll(
      /\[(?:apply(?: now| online| here| for this (?:job|position))?|submit application|application form)\]\(([^)\s]+)\)/gi,
    ),
  ];
  const host = source.hostname.replace(/^www\./, '');
  const targets = new Set(
    links
      .map((m) => safe(m[1], source))
      .filter(
        (u) =>
          u &&
          (u.pathname !== '/' || u.search) &&
          (u.hostname.replace(/^www\./, '') === host ||
            u.hostname.endsWith('.' + host) ||
            ats.test(u.hostname)),
      )
      .map((u) => u.href),
  );
  if (!links.length && lines.some((s) => /^apply( now| online)?$/i.test(s))) targets.add(source.href);
  const apply_url = targets.size === 1 ? [...targets][0] : null;
  const work_mode = field('work mode|workplace type');
  const d = {
    title: title?.slice(0, 240),
    employer,
    place,
    profession,
    summary: summary?.slice(0, 5000),
    eligibility: eligibility?.slice(0, 1000),
    apply_url,
    closes,
    rolling,
    open_without_deadline: openWithoutDeadline,
    work_mode: /^(Remote|Hybrid|On-site)$/.test(work_mode) ? work_mode : null,
    evidence: {
      deadline: openWithoutDeadline ? 'Open on Greenhouse; no deadline published' :
        dates.join('; ').slice(0, 240) || text.match(/.{0,35}(?:until filled|rolling).{0,45}/i)?.[0],
      application: links[0]?.[0].slice(0, 2200),
      checked: new Date(now).toISOString(),
      open_without_deadline: openWithoutDeadline,
    },
  };
  const missing = Object.entries({ title, employer, place, profession })
    .filter(([, v]) => !v || v.length > 240 || /^(n\/a|unknown|not specified|tba|tbd)$/i.test(v))
    .map(([k]) => k);
  if (!summary || summary.length < 45) missing.push('description');
  if (!eligibility || eligibility.length < 12) missing.push('eligibility');
  if (!apply_url || targets.size > 1 || links.some((m) => !safe(m[1], source)))
    missing.push('official Apply link');
  if (
        (!closes && !rolling && !openWithoutDeadline) ||
    (rolling && dates.some((s) => !/^open until filled$|^rolling deadline$/i.test(s)))
  )
    missing.push('clear deadline');
  if (
    (closes && closes < new Date(now + 18000000).toISOString().slice(0, 10)) ||
    /\b(applications (?:are )?closed|vacancy expired|no longer accepting applications)\b/i.test(text)
  )
    return { ...d, reason: 'Closed or expired' };
  if (
    !ats.test(host) &&
    !/(^|\.)(gov|edu|ac|gob|go)\.|\.int$/.test(host) &&
    !host.split('.').some(
      (part) =>
        part.length > 3 &&
        employer
          ?.toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .includes(part),
    )
  )
    missing.push('provider identity');
  if (new Set(values('job title|position title|scholarship name')).size > 1)
    missing.push('single listing');
  return missing.length ? { ...d, reason: 'Verify: ' + missing.join(', ') } : d;
}
export async function enrich(env) {
  const sql = neon(env.DISCOVERY_DATABASE_URL);
  const rows = await sql`SELECT * FROM opportunity_ingest.claim_extract()`;
  if (!rows.length) return;
  const urls = rows.map((r) => r.url).filter((u) => safe(u));
  let results = [];
  try {
    if (urls.length) {
      const response = await fetch('https://api.tavily.com/extract', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + env.TAVILY_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls, extract_depth: 'basic', format: 'markdown' }),
        signal: AbortSignal.timeout(18000),
      });
      if (response.ok) results = (await response.json()).results || [];
    }
  } catch {
    /* The database lease bounds transient retries. */
  }
  const drafts = await Promise.all(
    rows.map(async (r) => {
      const result =
        Array.isArray(results) &&
        results.find((x) => x?.url === r.url && typeof x.raw_content === 'string');
      const raw = result?.raw_content;
      const draft = prepare(r.url, raw);
      if (!draft.reason || draft.reason === 'Closed or expired') return draft;
      const schema = await loadSchema(r.url);
      if (!schema) return draft;
      const verifiedAt = Date.now();
      const structured = prepare(r.url, schema.text, verifiedAt, schema);
      const merged = structured.reason && raw
        ? prepare(r.url, schema.text + '\n' + raw, verifiedAt, schema)
        : structured;
      if (merged.evidence) merged.evidence.structured = true;
      return merged;
    }),
  );
  await sql.transaction(
    rows.map(
      (r, i) =>
        sql`SELECT opportunity_ingest.finish_extract(${r.candidate},${r.version},${JSON.stringify(drafts[i])}::jsonb)`,
    ),
  );
  await env.CLOCK.put(
    'extraction',
    new Date().toISOString() +
      ' · ' +
      drafts.filter((d) => !d.reason).length +
      ' ready / ' +
      rows.length +
      ' checked',
  );
  return rows.length;
}
