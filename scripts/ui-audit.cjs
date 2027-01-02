const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const base = 'http://localhost:3258';
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3258'], {
  env: {
    ...process.env,
    NEON_AUTH_BASE_URL: 'https://example.invalid/auth',
    NEON_AUTH_COOKIE_SECRET: 'testing-only-long-string-for-cookie-secret',
  },
});
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (let i = 0; i < 30; i++) {
      try {
        await fetch(base);
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    for (const method of ['GET', 'POST'])
      assert.ok([401, 403].includes((await fetch(base + '/api/admin/discovery', { method })).status));
    const p = await browser.newPage({ baseURL: base });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => {
      window.shifts = 0;
      new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => {
          if (!e.hadRecentInput) window.shifts += e.value;
        }),
      ).observe({ type: 'layout-shift', buffered: true });
    });
    await p.route('**/api/**', (r) =>
      r.fulfill({
        json:
          { '/api/auth/me': { user: null }, '/api/jobs': { jobs: [] }, '/api/opportunities': [] }[
            new URL(r.request().url()).pathname
          ] || {},
      }),
    );
    for (const width of [375, 1280]) {
      await p.setViewportSize({ width, height: 840 });
      for (const path of [
        '/',
        '/jobs',
        '/jobs?kind=scholarship',
        '/jobs?kind=other',
        '/about',
        '/contact',
        '/companies',
        '/career-path',
        '/jobseekers',
        '/login',
        '/signup',
        '/login?destination=admin',
      ]) {
        await p.goto(path);
        if (path === '/') await p.reload();
        await p.waitForTimeout(350);
        const metrics = await p.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          window.shifts,
          document.querySelector('h1')?.textContent?.slice(0, 15),
        ]);
        console.log(width, path, ...metrics);
        if (metrics[0] > 0 || metrics[1] > 0.1) errors.push([width, path, metrics]);
      }
    }
    await p.route('**/api/opportunities', (r) =>
      r.fulfill({
        json: [
          {
            id: '44',
            title: 'Research fellowship',
            kind: 'scholarship',
            employer: 'Example',
            place: 'Lahore',
            profession: 'Research',
            apply_url: 'https://example.edu/apply',
            rolling: true,
          },
        ],
      }),
    );
    await p.goto('/');
    await p.getByRole('link', { name: 'Browse opportunities' }).click();
    assert.equal(new URL(p.url()).hash, '#opportunity-feed');
    assert.equal(await p.locator('html').evaluate((el) => getComputedStyle(el).scrollBehavior), 'auto');
    await p.setViewportSize({ width: 375, height: 840 });
    await p.goto('/jobs?kind=scholarship');
    await p.getByRole('button', { name: /Research fellowship/i }).click();
    await p.waitForURL(/selected=ext%3A44/);
    await p
      .locator('.career-detail a[href="https://example.edu/apply"]')
      .first()
      .waitFor({ timeout: 4000 });
    await p.getByRole('button', { name: 'Results', exact: true }).click();
    await p.waitForURL((url) => !url.searchParams.has('selected'));
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.goto('/jobs');
    assert.equal(await p.locator('h1').evaluate((el) => getComputedStyle(el).animationName), 'none');
    assert.equal(
      await p.locator('.career-search button').evaluate((b) => getComputedStyle(b).transitionDuration),
      '0s',
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
