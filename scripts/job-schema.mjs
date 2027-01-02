// Only load direct public job pages on known recruitment platforms. Never follow redirects.
const providers =
  /^(jobs\.lever\.co|(?:job-)?boards(?:\.eu)?\.greenhouse\.io|jobs\.ashbyhq\.com|jobs\.smartrecruiters\.com|apply\.workable\.com)$/;
function plain(value) {
  return typeof value === 'string'
    ? value
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/\s+/g, ' ')
        .trim()
    : '';
}
export function jobSchema(html) {
  const jobs = [];
  for (const m of html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const data = JSON.parse(m[1]);
      for (const item of [data].flat())
        for (const node of item?.['@graph'] || [item]) {
          if (node?.['@type'] === 'JobPosting') jobs.push(node);
        }
    } catch {
      /* Other embedded blocks may not be JSON. */
    }
  }
  if (jobs.length !== 1) return '';
  const job = jobs[0];
  const address = job.jobLocation?.address;
  const fields = {
    'Job title': plain(job.title),
    Employer: plain(job.hiringOrganization?.name),
    Location: [
      plain(address?.addressLocality),
      plain(address?.addressRegion),
      plain(address?.addressCountry?.name || address?.addressCountry),
    ]
      .filter(Boolean)
      .join(', '),
    Profession: plain(job.occupationalCategory) || plain(job.industry),
    Description: plain(job.description).slice(0, 2500),
    Eligibility:
      plain(job.qualifications) || plain(job.experienceRequirements) || plain(job.educationRequirements),
    Deadline: plain(job.validThrough),
  };
  return Object.entries(fields)
    .filter(([, v]) => v)
    .map(([k, v]) => k + ': ' + v)
    .join('\n');
}
export async function loadSchema(url) {
  const u = URL.parse(url);
  if (
    !u ||
    u.protocol !== 'https:' ||
    u.port ||
    u.username ||
    u.password ||
    !providers.test(u.hostname) ||
    u.pathname.split('/').filter(Boolean).length < 2
  )
    return '';
  try {
    const response = await fetch(u, { redirect: 'error', signal: AbortSignal.timeout(4000) });
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return '';
    const decoder = new TextDecoder();
    let html = '';
    for await (const chunk of response.body) {
      html += decoder.decode(chunk, { stream: true });
      if (html.length > 450000) break;
    }
    return jobSchema(html);
  } catch {
    return '';
  }
}
