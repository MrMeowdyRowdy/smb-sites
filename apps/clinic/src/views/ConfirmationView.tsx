import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { type Locale } from '@smb/i18n';
import { Shell } from '@/components/Shell';
import { bookingPath, copy } from '@/copy';
import { content } from '@/lib/content';
import { COLUMNS, type Appointment, pool } from '@/lib/db';
import { notFoundMetadata } from '@/seo';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One query per request: the title and the page both need the row. */
const find = cache(async (id: string): Promise<Appointment | undefined> =>
  UUID.test(id) ? (await pool().query<Appointment>(`SELECT ${COLUMNS} FROM appointments WHERE id = $1`, [id])).rows[0] : undefined,
);

const heading = (a: Appointment, locale: Locale) => (a.status === 'cancelled' ? copy(locale).cancelledTitle : copy(locale).confirmedTitle);

export async function confirmationMetadata(locale: Locale, id: string): Promise<Metadata> {
  const a = await find(id);
  return a ? { title: `${heading(a, locale)} | ${content.name}`, robots: { index: false } } : notFoundMetadata(locale);
}

export async function ConfirmationView({ locale, id }: { locale: Locale; id: string }) {
  const a = await find(id);
  if (!a) notFound();
  const c = copy(locale);
  const svc = content.services.find((s) => s.id === a.service);
  return (
    <Shell locale={locale} switchTo={locale === 'es' ? `/en/appointment/${id}` : `/cita/${id}`}>
      <h1>{heading(a, locale)}</h1>
      {a.status === 'cancelled' ? <p role="status">{c.cancelled}</p> : <p>{c.confirmedIntro}</p>}
      <dl className="card">
        <dt>{c.labels.service}</dt><dd>{svc?.[locale] ?? a.service}</dd>
        <dt>{c.labels.day}</dt><dd>{a.day}</dd>
        <dt>{c.labels.time}</dt><dd>{a.slot}</dd>
        <dt>{c.labels.name}</dt><dd>{a.name}</dd>
        <dt>{c.labels.phone}</dt><dd>{a.phone}</dd>
        <dt>{c.labels.code}</dt><dd>{a.id.slice(0, 8)}</dd>
      </dl>
      <p><a href={bookingPath(locale)}>{c.another}</a></p>
    </Shell>
  );
}
