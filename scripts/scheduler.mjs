import { enrich } from './enrich.mjs';
import { neon } from '@neondatabase/serverless';
import { run } from './discover-opportunities.mjs';

async function collect(env, settings, manual) {
  let status;
  try {
    const sql = neon(env.DISCOVERY_DATABASE_URL);
    if ((await sql`SELECT opportunity_ingest.has_extract_backlog() AS pending`)[0].pending) {
      await env.CLOCK.put('last', 'Finishing the existing queue before searching for more.');
      return;
    }
    if (!manual && !(await sql`SELECT opportunity_ingest.claim_day() AS ok`)[0].ok) return;
    status = await run(env, settings.kinds);
  } catch {
    status = 'Failed: check Worker secrets, Neon and Tavily quota';
  }
  await env.CLOCK.put('last', new Date().toISOString() + ' • ' + status);
}
async function processQueue(env) {
  if ((await env.CLOCK.get('pauseExtraction')) === 'yes') return;
  for (let batch = 0; batch < 2; batch++) {
    if (!(await enrich(env))) break;
  }
}
export default {
  async scheduled(event, env) {
    const config = await env.CLOCK.get('config', 'json');
    const time = new Date(event.scheduledTime + 18000000).toISOString().slice(11, 16);
    if (!config) return;
    if (config.enabled && time === config.time) await collect(env, config, false);
    await processQueue(env);
  },
  async fetch(req, env, ctx) {
    if (!env.CONTROL_TOKEN || req.headers.get('Authorization') !== 'Bearer ' + env.CONTROL_TOKEN)
      return new Response(null, { status: 403 });
    const config = (await env.CLOCK.get('config', 'json')) || {
      enabled: false,
      time: '08:00',
      kinds: ['job', 'scholarship', 'other'],
    };
    if (req.method === 'POST') {
      const body = await req.json();
      if (body.action === 'run')
        ctx.waitUntil(
          collect(env, config, true).then(() => processQueue(env)),
        );
      else {
        if (
          !/^([01]\d|2[0-3]):[0-5][05]$/.test(body.time) ||
          !Array.isArray(body.kinds) ||
          !body.kinds.some((k) => ['job', 'scholarship', 'other'].includes(k))
        )
          return new Response(null, { status: 400 });
        await env.CLOCK.put(
          'config',
          JSON.stringify({ time: body.time, enabled: !!body.enabled, kinds: body.kinds }),
        );
        return Response.json(body);
      }
    }
    return Response.json({
      ...config,
      extraction: await env.CLOCK.get('extraction'),
      last: await env.CLOCK.get('last'),
    });
  },
};
