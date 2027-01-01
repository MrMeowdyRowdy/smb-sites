import { describe, expect, it } from 'vitest';
import { readBody } from './body';

const post = (body: BodyInit, headers: Record<string, string> = {}) => new Request('http://x/', { method: 'POST', body, headers, duplex: 'half' } as RequestInit);

describe('readBody', () => {
  it('returns a body within the limit, also one split inside a character', async () => {
    expect(await readBody(post('{"a":"ñ"}'), 100)).toBe('{"a":"ñ"}');
    const [n, tilde] = new TextEncoder().encode('ñ');
    const split = new ReadableStream({ start(c) { c.enqueue(Uint8Array.of(n)); c.enqueue(Uint8Array.of(tilde)); c.close(); } });
    expect(await readBody(post(split), 100)).toBe('ñ');
  });
  it('refuses by Content-Length before reading', async () => expect(await readBody(post('x', { 'content-length': '101' }), 100)).toBeNull());
  it('stops a stream without Content-Length at the limit', async () => {
    let sent = 0;
    const endless = new ReadableStream({ pull(c) { sent++; c.enqueue(new Uint8Array(60)); } });
    expect(await readBody(post(endless), 100)).toBeNull();
    expect(sent).toBeLessThan(6);
  });
});
