import type pg from 'pg';
import type { BookingInput } from './validate';

const MAX_UPCOMING_PER_PHONE = 3;

/**
 * Stores a booking unless the phone is at its cap or the slot is gone. One transaction holds a lock on the phone, so parallel requests
 * from one phone are counted one after the other. The slot needs no lock: the partial unique index on (day, slot) decides.
 * Phones match on their last 9 digits, so 099 123 4567 and +593 99 123 4567 are one number (Ecuador).
 */
export async function createBooking(pool: pg.Pool, b: BookingInput, now: { date: string; time: string }): Promise<{ id: string } | 'limit' | 'taken'> {
  const phoneKey = b.phone.replace(/\D/g, '').slice(-9);
  const db = await pool.connect();
  let failure: Error | undefined;
  try {
    await db.query('BEGIN');
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [phoneKey]);
    const upcoming = await db.query(
      "SELECT count(*)::int AS n FROM appointments WHERE status = 'booked' AND right(regexp_replace(phone, '\\D', '', 'g'), 9) = $1 AND (day > $2 OR (day = $2 AND slot > $3))",
      [phoneKey, now.date, now.time],
    );
    if (upcoming.rows[0].n >= MAX_UPCOMING_PER_PHONE) {
      await db.query('ROLLBACK');
      return 'limit';
    }
    const r = await db.query('INSERT INTO appointments (service, day, slot, name, phone) VALUES ($1, $2, $3, $4, $5) RETURNING id', [b.service, b.date, b.time, b.name, b.phone]);
    await db.query('COMMIT');
    return { id: r.rows[0].id };
  } catch (err) {
    await db.query('ROLLBACK').catch((e: Error) => { failure = e; });
    if ((err as { code?: string }).code === '23505') return 'taken';
    throw err;
  } finally {
    db.release(failure); // a connection that could not roll back is dropped, not reused
  }
}
