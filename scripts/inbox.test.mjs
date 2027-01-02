import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
const q = async (s, p = []) => (await db.query(s, p)).rows;
await db.exec('CREATE ROLE career_discovery;CREATE ROLE career_discovery_worker;');
for (const f of ['opportunity-inbox', 'enrichment', 'enrichment'])
  await db.exec(fs.readFileSync('database/' + f + '.sql', 'utf8'));
await db.exec(
  "insert into opportunity_ingest.candidates(kind,title,source_url,search_query) select 'job','test','https://example.edu/'||i,'search' from generate_series(1,40)i;set role career_discovery_worker",
);
const claim = () => q('select * from opportunity_ingest.claim_extract()');
const batch = await claim();
assert.equal(batch.length, 5);
await assert.rejects(q("update opportunity_ingest.candidates set review_status='approved'"));
const finish = (r) =>
  q("select opportunity_ingest.finish_extract($1,$2,'{}') ok", [r.candidate, r.version]);
assert.ok((await finish(batch[0]))[0].ok);
assert.ok(!(await finish(batch[0]))[0].ok);
await db.exec(
  "reset role; update opportunity_ingest.candidates set lease_until=now()-interval '1 hour' where enrichment='processing';set role career_discovery_worker",
);
assert.ok((await claim()).some((x) => x.candidate === batch[1].candidate));
assert.ok(!(await finish(batch[1]))[0].ok);
assert.equal((await claim()).length, 5);
assert.equal((await claim()).length, 5);
assert.equal((await claim()).length, 5); // Backlogs can exceed the old 20/day ceiling.
assert.equal((await q('select opportunity_ingest.has_extract_backlog() AS pending'))[0].pending, true);
await db.exec("reset role; update opportunity_ingest.extract_usage set batches=250;set role career_discovery_worker");
assert.equal((await claim()).length, 0);
await db.exec('reset role');
assert.equal(
  (await q("select * from opportunity_ingest.candidates where review_status!='pending'")).length,
  0,
);
assert.equal((await q("select enrichment from opportunity_ingest.candidates where id=$1",[batch[0].candidate]))[0].enrichment,'needs_research');
console.log('SQL PASS');
import { registerHooks } from 'node:module';
const hook = registerHooks({
  resolve(name, ctx, next) {
    const body = name.endsWith('/admin-guard')
      ? 'export const requireAdmin=async()=>({})'
      : name.endsWith('/neon-db')
        ? 'export const getNeonSql=()=>globalThis.testSql'
        : null;
    return body
      ? { url: 'data:text/javascript,' + encodeURIComponent(body), shortCircuit: true }
      : next(name, ctx);
  },
});
globalThis.testSql = (strings, ...params) =>
  q(
    strings.reduce((a, b, i) => a + '$' + i + b),
    params,
  );
const discovery = await import('../app/api/admin/discovery/route.js');
const listings = await import('../app/api/opportunities/route.js');
hook.deregister();
const inbox = async () => (await (await discovery.GET()).json()).rows;
const post = (x) =>
  discovery.POST(
    new Request('https://test.local/api/admin/discovery', {
      method: 'POST',
      headers: { origin: 'https://test.local', 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'approve',
        checked: true,
        id: x.id,
        version: x.version,
        apply_url: 'https://bad.example/',
      }),
    }),
  );
assert.equal((await post((await inbox())[0])).status, 409);
await db.exec(
  "update opportunity_ingest.candidates set reason=null,enrichment='ready',evidence='{}',summary=repeat('description ',8),eligibility='A graduate degree',employer='University',profession='Math',place='Lahore',deadline=current_date+10,apply_url='https://example.edu/apply' where id in (1,2,3);update opportunity_ingest.candidates set deadline=current_date-2 where id=3",
);
const ready = (await inbox()).filter((r) => r.bucket === 'ready');
assert.equal(ready.length, 2);
assert.equal((await post((await inbox()).find((r) => r.id === '3'))).status, 409);
assert.equal((await post(ready[0])).status, 200);
assert.equal((await post(ready[0])).status, 409);
assert.equal((await post(ready[1])).status, 409);
const visible = await (await listings.GET()).json();
assert.equal(visible.length, 1);
assert.equal(visible[0].apply_url, 'https://example.edu/apply');
await db.close();
console.log('Approval, expiry, duplicate and public API pass');
