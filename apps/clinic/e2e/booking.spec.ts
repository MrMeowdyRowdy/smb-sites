import { expect, test } from '@playwright/test';
import pg from 'pg';
import { book, databaseUrl, freeDay, randomPhone } from './helpers';

test('books a free slot and shows the confirmation', async ({ page, request }) => {
  const date = await freeDay(request, '10:00');
  await page.goto('/');
  await page.getByLabel('Servicio').selectOption('filling');
  await page.getByLabel('Fecha').fill(date);
  await page.getByText('10:00', { exact: true }).click();
  await page.getByLabel('Nombre completo').fill('Ana Pérez');
  await page.getByLabel('Teléfono').fill(randomPhone());
  await page.getByRole('button', { name: 'Reservar cita' }).click();

  await expect(page).toHaveURL(/\/cita\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: 'Cita confirmada' })).toBeVisible();
  await expect(page.getByText('Ana Pérez')).toBeVisible();
  await expect(page.getByText(date)).toBeVisible();
  await expect(page.getByText('10:00')).toBeVisible();
});

test('validation errors are shown and nothing is booked', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reservar cita' }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(page).toHaveURL('/');
});

test('a taken slot is disabled and the API refuses a second booking (409)', async ({ page, request }) => {
  const date = await freeDay(request, '11:00');
  expect((await book(request, date, '11:00', 'Primero')).status()).toBe(201);
  const second = await book(request, date, '11:00', 'Segundo');
  expect(second.status()).toBe(409);
  expect(await second.json()).toEqual({ errors: { time: 'unavailable' } });

  await page.goto('/');
  await page.getByLabel('Fecha').fill(date);
  await expect(page.getByLabel(/^11:00/)).toBeDisabled();
});

test('losing the race for a slot shows an error and frees nothing', async ({ page, request }) => {
  const date = await freeDay(request, '15:30');
  await page.goto('/');
  await page.getByLabel('Fecha').fill(date);
  await page.getByText('15:30', { exact: true }).click();
  await page.getByLabel('Nombre completo').fill('Segundo Paciente');
  await page.getByLabel('Teléfono').fill(randomPhone());
  expect((await book(request, date, '15:30', 'Ganador')).status()).toBe(201); // someone else books first
  await page.getByRole('button', { name: 'Reservar cita' }).click();
  await expect(page.getByText('Esa hora ya no está disponible')).toBeVisible();
  await expect(page.getByLabel(/^15:30/)).toBeDisabled();
});

test('English pair works', async ({ page }) => {
  await page.goto('/en');
  await expect(page.getByRole('heading', { name: 'Book your appointment' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('link', { name: 'Español' }).click();
  await expect(page).toHaveURL('/');
});

test('rejects bad input at the API', async ({ request }) => {
  const r = await request.post('/api/appointments', { data: { service: 'nope', date: '2020-01-01', time: '09:00', name: 'x', phone: 'abc' } });
  expect(r.status()).toBe(400);
});

test('one phone gets at most 3 upcoming appointments (429 on the 4th)', async ({ request }) => {
  const date = await freeDay(request, '12:00', '12:30', '13:00', '13:30');
  const phone = randomPhone();
  for (const t of ['12:00', '12:30', '13:00']) expect((await book(request, date, t, 'Tope', phone)).status()).toBe(201);
  const fourth = await book(request, date, '13:30', 'Tope', phone.replace('+593 ', '0').replace(/ /g, '')); // same number, local format
  expect(fourth.status()).toBe(429);
  expect(await fourth.json()).toEqual({ errors: { phone: 'limit' } });
});

test('the phone cap holds for parallel requests', async ({ request }) => {
  const times = ['09:00', '09:30', '10:30', '11:30', '14:30', '15:00'];
  const date = await freeDay(request, ...times);
  const phone = randomPhone();
  // With database access, hold a lock that blocks inserts but not counts: every request has then counted before the first one is stored.
  const db = process.env.E2E_BASE_URL ? null : new pg.Client({ connectionString: databaseUrl });
  await db?.connect();
  await db?.query('BEGIN; LOCK TABLE appointments IN SHARE ROW EXCLUSIVE MODE');
  const pending = Promise.all(times.map(async (t) => (await book(request, date, t, 'Carrera', phone)).status()));
  await new Promise((r) => setTimeout(r, 500));
  await db?.query('COMMIT');
  await db?.end();
  const got = await pending;
  expect(got.sort()).toEqual([201, 201, 201, 429, 429, 429]);
});

test('bad requests get a 4xx, never a 500 or a stored row', async ({ request }) => {
  const date = await freeDay(request, '16:00');
  const good = { service: 'checkup', date, time: '16:00', name: 'Ana', phone: randomPhone() };
  const post = async (over: object) => (await request.post('/api/appointments', { data: { ...good, ...over } })).status();
  expect(await post({ phone: `0977777777${'-'.repeat(100)}` })).toBe(400);
  expect(await post({ phone: `0977777777${'-'.repeat(100_000)}` })).toBe(413);
  expect(await post({ name: 'Ana\u0000' })).toBe(400);
  expect(await post({ date: '2026-13-01' })).toBe(400);
  expect((await request.get('/api/slots?date=2026-13-01')).status()).toBe(400);
  expect(await freeDay(request, '16:00')).toBe(date);
});

const slotsAnswer = (time: string) => ({ json: { slots: [{ time, free: true }] } });

test('a date picked while the scripts are still loading gets its times', async ({ page, request }) => {
  const date = await freeDay(request);
  await page.route('**/_next/static/**/*.js', async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await page.getByLabel('Fecha').fill(date); // waits until the field is enabled
  await expect(page.locator('.slots')).toBeVisible();
});

test('a slow answer for an earlier date does not replace the chosen one', async ({ page, request }) => {
  const first = await freeDay(request);
  const second = new Date(Date.parse(first) + 86_400_000).toISOString().slice(0, 10);
  let answered = () => {};
  const late = new Promise<void>((r) => { answered = r; });
  await page.route(`**/api/slots?date=${first}`, async (route) => {
    await new Promise((r) => setTimeout(r, 600));
    await route.fulfill(slotsAnswer('16:30')).catch(() => {}); // the page may have cancelled it
    answered();
  });
  await page.route(`**/api/slots?date=${second}`, (route) => route.fulfill(slotsAnswer('09:00')));
  await page.goto('/');
  await page.getByLabel('Fecha').fill(first);
  await page.getByLabel('Fecha').fill(second);
  await expect(page.locator('.slots')).toHaveText('09:00');
  await late;
  await page.evaluate(() => new Promise((r) => setTimeout(r, 100)));
  await expect(page.locator('.slots')).toHaveText('09:00');
});

test('a failed slots request says so and can be retried', async ({ page, request }) => {
  const date = await freeDay(request);
  let fail = true;
  await page.route('**/api/slots?*', (route) => (fail ? route.fulfill({ status: 500 }) : route.fulfill(slotsAnswer('09:00'))));
  await page.goto('/');
  await page.getByLabel('Fecha').fill(date);
  await expect(page.getByText('No pudimos cargar las horas.')).toBeVisible();
  await expect(page.getByText('No hay horas ese día')).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.locator('.slots')).toHaveText('09:00');
});
