import type { APIRequestContext } from '@playwright/test';

/** A Monday-to-Friday date `minAhead` or more days from now (UTC-5 clock, like the clinic). */
export function weekdayAhead(minAhead = 2): string {
  const d = new Date(Date.now() - 5 * 3600_000);
  d.setUTCDate(d.getUTCDate() + minAhead);
  while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * The first weekday on which every one of `times` is still free. Each test books its own times, so tests never compete in parallel,
 * and a retry or a second run against the same database finds a later day instead of its own leftovers.
 */
export async function freeDay(request: APIRequestContext, ...times: string[]): Promise<string> {
  for (let ahead = 2; ahead < 56; ahead++) {
    const date = weekdayAhead(ahead);
    const { slots } = (await (await request.get(`/api/slots?date=${date}`)).json()) as { slots: { time: string; free: boolean }[] };
    if (times.every((t) => slots.some((s) => s.time === t && s.free))) return date;
  }
  throw new Error(`no weekday has ${times.join(', ')} free`);
}

/** A random Ecuadorian mobile number, so tests never share a phone and trip the per-phone cap. */
export const randomPhone = () => `+593 99 ${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;

export const book = (request: APIRequestContext, date: string, time: string, name = 'Paciente API', phone = randomPhone()) =>
  request.post('/api/appointments', { data: { service: 'cleaning', date, time, name, phone } });

export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'e2e-admin-password';

export const databaseUrl = process.env.DATABASE_URL ?? 'postgres://clinic:clinic@127.0.0.1:5433/clinic';
