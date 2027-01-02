// Only load direct public job pages on known recruitment platforms. Never follow redirects.
const providers =
  /^(jobs\.lever\.co|(?:job-)?boards(?:\.eu)?\.greenhouse\.io|jobs\.ashbyhq\.com|jobs\.smartrecruiters\.com|apply\.workable\.com)$/;
function plain(value) {
  return typeof value === 'string'
    ? value
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&#(?:39|x27);|&apos;/gi, "'")
        .replace(/&quot;|&#34;/gi, '"')
        .replace(/\s+/g, ' ')
        .trim()
    : '';
}
export function greenhouseFields(job, source) {
  const content = typeof job.content === 'string' ? job.content : '';
  const lines = content.replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/<\/(?:p|li|div|h[1-6])\s*>|<br\s*\/?>/gi, '\n')
    .split('\n').map(plain).filter(Boolean);
  const requirements = lines.findIndex((line) =>
    /^(?:(?:minimum|required|basic) )?(?:qualifications|requirements|what you bring|what you(?:['’]ll| will) need|what we(?:['’]re| are) looking for|who you are|about you):?$/i.test(line),
  );
  const metadata = Array.isArray(job.metadata) ? job.metadata : [];
  const field = metadata.find((item) => /^(department|job family|function|category)$/i.test(item?.name));
  const fields = {
    'Job title': plain(job.title),
    Employer: plain(job.company_name),
    Location: plain(job.location?.name),
    Profession: plain(field?.value) || plain(job.title),
    Description: lines.join(' ').slice(0, 1600),
    Eligibility: requirements >= 0 ? lines[requirements + 1] : null,
    Deadline: /^\d{4}-\d{2}-\d{2}$/.test(job.application_deadline ?? '') ? job.application_deadline : null,
  };
  return [
    ...Object.entries(fields).filter(([, value]) => value).map(([label, value]) => label + ': ' + value),
    '[Apply now](' + source + ')',
  ].join('\n');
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
    const greenhouse = /^(?:job-)?boards(?:\.eu)?\.greenhouse\.io$/.test(u.hostname)
      && u.pathname.match(/^\/([a-z0-9_-]+)\/jobs\/(\d+)\/?$/i);
    if (greenhouse) {
      const [, board, id] = greenhouse;
      const response = await fetch('https://boards-api.greenhouse.io/v1/boards/' + board + '/jobs/' + id + '?questions=true', {
        redirect: 'error',
        signal: AbortSignal.timeout(4000),
      });
      if (response.ok) {
        const job = await response.json();
        if (String(job.id) === id && job.title && job.content) {
          return {
            text: greenhouseFields(job, u.href),
            openWithoutDeadline: Object.hasOwn(job, 'application_deadline')
              && job.application_deadline === null
              && Array.isArray(job.questions) && job.questions.length > 0,
          };
        }
      }
    }
    const response = await fetch(u, { redirect: 'error', signal: AbortSignal.timeout(4000) });
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return '';
    const decoder = new TextDecoder();
    let html = '';
    for await (const chunk of response.body) {
      html += decoder.decode(chunk, { stream: true });
      if (html.length > 450000) break;
    }
    const text = jobSchema(html);
    return text ? { text } : null;
  } catch {
    return '';
  }
}
