import { expect, test } from '@playwright/test';
import { book, freeDay } from './helpers';

test('every page sends the security headers and runs clean under them', async ({ page, request }) => {
  const date = await freeDay(request, '16:00');
  const { id } = await (await book(request, date, '16:00', 'Cabeceras')).json();
  const problems: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.message));

  const nonces = new Set<string>();
  for (const path of ['/', '/en', '/admin', `/cita/${id}`, '/no-existe']) {
    const res = (await page.goto(path, { waitUntil: 'networkidle' }))!;
    const h = res.headers();
    const nonce = /script-src 'self' 'nonce-([^']+)' 'strict-dynamic';/.exec(h['content-security-policy'])?.[1];
    expect(nonce, path).toBeTruthy();
    nonces.add(nonce!);
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['x-powered-by']).toBeUndefined();
  }
  expect(nonces.size).toBe(5); // fresh per request
  expect(problems).toEqual([]);

  // Hydrated under the policy: React enables the fields, and the slot list is client-side only.
  await page.goto('/');
  await page.getByLabel('Fecha').fill(date);
  await expect(page.locator('.slots')).toBeVisible();
});

test('the policy blocks an injected inline script', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const s = document.createElement('div');
    s.innerHTML = '<img src="x" onerror="window.injected = true">';
    document.body.append(s);
  });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => 'injected' in window)).toBe(false);
});

for (const [path, lang, title] of [
  ['/no-existe', 'es', 'Página no encontrada'],
  ['/cita/00000000-0000-0000-0000-000000000000', 'es', 'Página no encontrada'],
  ['/en/nope', 'en', 'Page not found'],
  ['/en/appointment/nope', 'en', 'Page not found'],
]) {
  test(`404 in the page's language: ${path}`, async ({ page }) => {
    expect((await page.goto(path))!.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page).toHaveTitle(`${title} | Dental Alameda`);
  });
}

test('the booking pages have a description, an icon and, with SITE_URL set, canonical and hreflang', async ({ page, request }) => {
  for (const [path, words] of [['/', 'clínica dental ficticia'], ['/en', 'fictional dental clinic']]) {
    await page.goto(path);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', new RegExp(words));
    const icon = await page.locator('link[rel="icon"]').getAttribute('href');
    expect((await request.get(icon!)).headers()['content-type']).toContain('image/svg+xml');
    if (process.env.E2E_BASE_URL) continue; // the address of an external instance is its own business
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', path === '/' ? 'https://clinic.example' : 'https://clinic.example/en');
    for (const [l, href] of [['es', 'https://clinic.example'], ['en', 'https://clinic.example/en'], ['x-default', 'https://clinic.example']])
      await expect(page.locator(`link[rel="alternate"][hreflang="${l}"]`)).toHaveAttribute('href', href);
  }
});
