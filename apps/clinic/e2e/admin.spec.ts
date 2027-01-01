import { expect, test } from '@playwright/test';
import { ADMIN_PASSWORD, book, freeDay } from './helpers';

test('admin sees upcoming appointments and cancels one, which frees the slot', async ({ page, request }) => {
  const date = await freeDay(request, '14:00');
  const name = `Paciente Admin ${date}`;
  expect((await book(request, date, '14:00', name)).status()).toBe(201);

  await page.goto('/admin');
  await page.getByLabel('Contraseña').fill('wrong');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('Contraseña incorrecta')).toBeVisible();

  await page.getByLabel('Contraseña').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Citas próximas' })).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: name });
  await expect(row).toContainText('14:00');

  await row.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(0);

  const slots = await (await request.get(`/api/slots?date=${date}`)).json();
  expect(slots.slots.find((s: { time: string }) => s.time === '14:00').free).toBe(true);
  expect((await book(request, date, '14:00', 'Reemplazo')).status()).toBe(201);
});

test('admin routes refuse requests without a session', async ({ request }) => {
  const r = await request.post('/api/admin/appointments/00000000-0000-0000-0000-000000000000/cancel', { maxRedirects: 0 });
  expect(r.status()).toBe(401);
});

test('the admin cookie is httpOnly', async ({ page, context }) => {
  await page.goto('/admin');
  await page.getByLabel('Contraseña').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Citas próximas' })).toBeVisible();
  const c = (await context.cookies()).find((x) => x.name === 'clinic_admin');
  expect(c?.httpOnly).toBe(true);
});

test('cancelling an unknown appointment is a 404, cancelling twice is not an error', async ({ page, request }) => {
  const date = await freeDay(request, '16:30');
  const { id } = await (await book(request, date, '16:30', 'Doble clic')).json();
  const cancel = (x: string) => page.request.post(`/api/admin/appointments/${x}/cancel`, { maxRedirects: 0 });
  await page.request.post('/api/admin/login', { form: { password: ADMIN_PASSWORD } });
  expect((await cancel('00000000-0000-0000-0000-000000000000')).status()).toBe(404);
  expect((await cancel(id)).status()).toBe(303);
  expect((await cancel(id)).status()).toBe(303);

  // The patient's page says it was cancelled, in the heading and the title too.
  await page.goto(`/cita/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cita cancelada');
  await expect(page).toHaveTitle('Cita cancelada | Dental Alameda');
  await page.goto(`/en/appointment/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Appointment cancelled');
});

test('the login refuses an oversized body (413)', async ({ request }) => {
  expect((await request.post('/api/admin/login', { form: { password: 'x'.repeat(10_000) }, maxRedirects: 0 })).status()).toBe(413);
});
