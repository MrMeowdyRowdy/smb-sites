import { readBody } from '@/lib/body';
import { createBooking } from '@/lib/booking';
import { content } from '@/lib/content';
import { pool } from '@/lib/db';
import { metrics } from '@/lib/metrics';
import { clinicNow } from '@/lib/slots';
import { validateBooking } from '@/lib/validate';

export const dynamic = 'force-dynamic';

const parse = (s: string): unknown => {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};

/** POST /api/appointments {service,date,time,name,phone} -> 201 {id} | 400 {errors} | 409 slot taken | 413 body too large | 429 phone has too many upcoming */
export async function POST(req: Request) {
  const body = await readBody(req, 4096);
  if (body === null) return Response.json({ errors: { form: 'server' } }, { status: 413 });
  const now = clinicNow(content.timezone);
  const v = validateBooking(parse(body), {
    serviceIds: content.services.map((s) => s.id),
    hours: content.hours,
    now,
    horizonDays: content.horizonDays,
  });
  if (!v.ok) return Response.json({ errors: v.errors }, { status: 400 });

  const r = await createBooking(pool(), v.value, now);
  if (r === 'limit') return Response.json({ errors: { phone: 'limit' } }, { status: 429 });
  if (r === 'taken') {
    metrics.conflicts.inc();
    return Response.json({ errors: { time: 'unavailable' } }, { status: 409 });
  }
  metrics.created.inc();
  return Response.json({ id: r.id }, { status: 201 });
}
