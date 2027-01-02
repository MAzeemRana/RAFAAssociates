import { enrich } from './enrich.mjs';
import { neon } from '@neondatabase/serverless';
import { run } from './discover-opportunities.mjs';

async function collect(env, settings, manual) {
  let status;
  try {
    const sql = neon(env.DISCOVERY_DATABASE_URL);
    if (!manual && !(await sql`SELECT opportunity_ingest.claim_day() AS ok`)[0].ok) return;
    status = await run(env, settings.kinds);
  } catch {
    status = 'Failed: check Worker secrets, Neon and Tavily quota';
  }
  await env.CLOCK.put('last', new Date().toISOString() + ' • ' + status);
}
export default {
  async scheduled(event, env) {
    const config = await env.CLOCK.get('config', 'json');
    const time = new Date(event.scheduledTime + 18000000).toISOString().slice(11, 16);
    if (!config?.enabled) return;
    if (time === config.time) await collect(env, config, false);
    const paused = (await env.CLOCK.get('pauseExtraction')) === 'yes';
    if (paused) return;
    const request = await env.CLOCK.get('backfill');
    const backfill = request === 'once' || request === 'refresh';
    if (backfill) await env.CLOCK.delete('backfill');
    if (request === 'refresh' && time !== config.time) await collect(env, config, true);
    // Four bounded batches after discovery, plus hourly retries if budget remains.
    const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    const elapsed = minutes(time) - minutes(config.time);
    if (backfill || (elapsed >= 0 && (elapsed < 20 || elapsed % 60 === 0))) await enrich(env);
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
          collect(env, config, true).then(async () => {
            if ((await env.CLOCK.get('pauseExtraction')) !== 'yes') await enrich(env);
          }),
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
