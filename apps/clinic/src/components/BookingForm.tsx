'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import type { Locale } from '@smb/i18n';
import { confirmationPath, type Copy } from '@/copy';
import { MAX_NAME, MAX_PHONE } from '@/lib/validate';

type Svc = { id: string; label: string };
type Slot = { time: string; free: boolean };
type Errors = Record<string, string>;

const noSubscribe = () => () => {};

export function BookingForm({ locale, c, services, min, max }: { locale: Locale; c: Copy; services: Svc[]; min: string; max: string }) {
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<Slot[] | 'error' | null>(null);
  const [time, setTime] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const slotsRequest = useRef<AbortController | null>(null);
  // False in the server HTML and while hydrating: the fields wait, because React would never hear about a date picked before it took over.
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);

  async function loadSlots(d: string) {
    setTime('');
    setSlots(null);
    slotsRequest.current?.abort(); // a slow answer for an earlier date must not replace this one
    if (!d) return;
    const request = (slotsRequest.current = new AbortController());
    try {
      const r = await fetch(`/api/slots?date=${encodeURIComponent(d)}`, { signal: request.signal });
      // 400 is a date outside the booking window: no times. Anything else is our failure, not a closed day.
      if (!r.ok && r.status !== 400) throw new Error(`slots: ${r.status}`);
      const next = r.ok ? (await r.json()).slots : [];
      if (!request.signal.aborted) setSlots(next);
    } catch {
      if (!request.signal.aborted) setSlots('error');
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const f = new FormData(e.currentTarget);
    const body = { service: f.get('service'), date, time, name: f.get('name'), phone: f.get('phone') };
    try {
      const r = await fetch('/api/appointments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.status === 201) {
        window.location.assign(confirmationPath(locale, (await r.json()).id));
        return;
      }
      const data = await r.json().catch(() => ({}));
      setErrors(Object.fromEntries(Object.entries((data.errors ?? { form: 'server' }) as Errors).map(([k, v]) => [k, c.errors[v as keyof Copy['errors']] ?? c.errors.server])));
      if (r.status === 409) loadSlots(date);
    } catch {
      setErrors({ form: c.errors.server });
    }
    setBusy(false);
  }

  const err = (k: string) => (errors[k] ? <p className="error" id={`${k}-err`} role="alert">{errors[k]}</p> : null);

  return (
    <form onSubmit={submit} noValidate className="card">
      <noscript><p className="error">{c.noScript}</p></noscript>
      <div>
        <label htmlFor="service">{c.service}</label>
        <select id="service" name="service" disabled={!ready} defaultValue={services[0].id}>
          {services.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        {err('service')}
      </div>
      <div>
        <label htmlFor="date">{c.date}</label>
        <input id="date" type="date" disabled={!ready} min={min} max={max} value={date} onChange={(e) => { setDate(e.target.value); loadSlots(e.target.value); }} aria-describedby="date-err" />
        {err('date')}
      </div>
      <fieldset>
        <legend>{c.slots}</legend>
        {slots === null ? <p className="muted">{date ? '…' : c.pickDate}</p> : slots === 'error' ? (
          <p className="error" role="alert">{c.slotsError} <button type="button" className="link" onClick={() => loadSlots(date)}>{c.retry}</button></p>
        ) : slots.length === 0 ? <p className="muted">{c.noSlots}</p> : (
          <div className="slots">
            {slots.map((s) => (
              <label key={s.time}>
                <input type="radio" name="time" value={s.time} checked={time === s.time} disabled={!s.free} onChange={() => setTime(s.time)} />
                <span>{s.time}{s.free ? '' : ` (${c.taken})`}</span>
              </label>
            ))}
          </div>
        )}
        {err('time')}
      </fieldset>
      <div>
        <label htmlFor="name">{c.name}</label>
        <input id="name" name="name" maxLength={MAX_NAME} disabled={!ready} autoComplete="name" aria-invalid={!!errors.name} aria-describedby="name-err" />
        {err('name')}
      </div>
      <div>
        <label htmlFor="phone">{c.phone}</label>
        <input id="phone" name="phone" type="tel" maxLength={MAX_PHONE} disabled={!ready} autoComplete="tel" aria-invalid={!!errors.phone} aria-describedby="phone-err" />
        {err('phone')}
      </div>
      {err('form')}
      <button type="submit" disabled={busy || !ready}>{busy ? c.sending : c.submit}</button>
    </form>
  );
}
