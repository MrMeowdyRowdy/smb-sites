import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import pg from 'pg';
import { databaseUrl } from './helpers';

test.skip(!!process.env.E2E_BASE_URL, 'needs direct access to the database');

// In its own schema, so the running app never sees it.
test('002 repairs rows that are already too long, can run twice, and leaves them cancellable', async () => {
  const c = new pg.Client({ connectionString: databaseUrl });
  const schema = `mig_${Date.now()}`;
  const sql = (f: string) => readFile(`migrations/${f}`, 'utf8');
  await c.connect();
  try {
    await c.query(`CREATE SCHEMA ${schema}`);
    await c.query(`SET search_path TO ${schema}`);
    await c.query(await sql('001_appointments.sql'));
    const add = (slot: string, name: string, phone: string) => c.query("INSERT INTO appointments (service, day, slot, name, phone) VALUES ('checkup', '2027-01-05', $1, $2, $3)", [slot, name, phone]);
    await add('09:00', 'Normal', '+593 99 638 9675');
    await add('09:30', 'n'.repeat(200), `+593 99 638 9675${'-'.repeat(5000)}`);

    await c.query(await sql('002_contact_length.sql'));
    await c.query(await sql('002_contact_length.sql'));

    const rows = (await c.query('SELECT name, phone FROM appointments ORDER BY slot')).rows;
    expect(rows).toEqual([{ name: 'Normal', phone: '+593 99 638 9675' }, { name: 'n'.repeat(80), phone: '+593996389675' }]);
    expect((await c.query("UPDATE appointments SET status = 'cancelled'")).rowCount).toBe(2);
    await expect(add('10:00', 'Ana', '9'.repeat(26))).rejects.toThrow('appointments_phone_length');
    await expect(add('10:00', 'n'.repeat(81), '0996389675')).rejects.toThrow('appointments_name_length');
  } finally {
    await c.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await c.end();
  }
});
