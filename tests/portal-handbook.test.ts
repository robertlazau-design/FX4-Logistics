// The standard handbook (src/portal/handbook.ts) and what drivers see when a text code fails.
// Run: npm test
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { createPortal, looksLikeACode, SmsError, whileWaking, type Deps } from '../api/portal';
import { STARTER_HANDBOOK, starterText } from '../src/portal/handbook';

describe('standard handbook', () => {
  it('fits what the server accepts for a rule', () => {
    const ids = new Set(STARTER_HANDBOOK.map((r) => r.id));
    const titles = new Set(STARTER_HANDBOOK.map((r) => r.title.toLowerCase()));
    expect(ids.size).toBe(STARTER_HANDBOOK.length);
    expect(titles.size).toBe(STARTER_HANDBOOK.length);
    for (const r of STARTER_HANDBOOK) {
      expect(r.title.length, r.id).toBeLessThanOrEqual(120);
      expect(r.points.length, r.id).toBeGreaterThan(0);
      expect(r.points.length, r.id).toBeLessThanOrEqual(20);
      for (const p of r.points) expect(p.length, p).toBeLessThanOrEqual(500);
    }
  });

  it('names a source for every rule', () => {
    for (const r of STARTER_HANDBOOK) expect(r.source.trim().length, r.id).toBeGreaterThan(10);
  });

  it('keeps pay and codes out', () => {
    for (const r of STARTER_HANDBOOK) {
      const all = [r.title, ...r.points, ...(r.ask ?? [])].join(' ');
      expect(all, r.id).not.toMatch(/\bpay\b|payday|paycheck|wages?\b|per mile|by the mile|direct deposit|time off|paid back/i);
      for (const p of r.points) expect(looksLikeACode(p), p).toBe(false);
    }
  });

  it('keeps open questions out of the rule text drivers would sign', () => {
    for (const r of STARTER_HANDBOOK) for (const p of r.points) expect(p, r.id).not.toMatch(/lawyer|Daniel to confirm|\?\s*$/i);
  });

  it('downloads as one text with every rule, source and open question', () => {
    const t = starterText();
    for (const r of STARTER_HANDBOOK) {
      expect(t).toContain(r.title);
      expect(t).toContain(r.source);
      for (const a of r.ask ?? []) expect(t).toContain(a);
    }
  });
});

describe('when a text code fails', () => {
  async function portalWith(err: unknown) {
    const pg = new PGlite();
    const deps: Deps = {
      db: { q: async (text, params = []) => (await pg.query(text, params as unknown[])).rows as Record<string, unknown>[] },
      env: { SESSION_SECRET: 'x'.repeat(40), OFFICE_EMAILS: 'daniel@fx4logistics.com', GOOGLE_CLIENT_ID: 'test' },
      sms: {
        send: async () => {
          throw err;
        },
        check: async () => false,
      },
      google: null,
      files: null,
      mail: null,
      now: () => Date.UTC(2026, 10, 30, 23, 0),
    };
    return createPortal(deps);
  }
  const join = (handle: (r: Request) => Promise<Response>) =>
    handle(
      new Request('https://www.fx4logistics.com/api/portal?op=code-send', {
        method: 'POST',
        headers: { 'x-fx4-portal': '1', 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Ray Driver', phone: '(503) 555-0199' }),
      }),
    );
  const errors: string[] = [];
  const quiet = () => {
    const was = console.error;
    console.error = (...a: unknown[]) => void errors.push(a.join(' '));
    return () => (console.error = was);
  };

  it('says the number looks wrong when Twilio says so', async () => {
    const done = quiet();
    const r = await join(await portalWith(new SmsError(400, 60200)));
    done();
    expect(r.status).toBe(400);
    expect(((await r.json()) as { error: string }).error).toMatch(/doesn’t look right/);
  });

  it('doesn’t count a refused text toward the 3-codes limit', async () => {
    const done = quiet();
    const handle = await portalWith(new SmsError(403, 21608));
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await join(handle)).status);
    done();
    expect(codes).toEqual([502, 502, 502, 502, 502]);
  });

  it('still stops one network after 20 tries an hour, sent or not', async () => {
    const done = quiet();
    const handle = await portalWith(new SmsError(403, 21608));
    const codes: number[] = [];
    for (let i = 0; i < 21; i++) codes.push((await join(handle)).status);
    done();
    expect(codes.slice(0, 20).every((c) => c === 502)).toBe(true);
    expect(codes[20]).toBe(429);
  });

  it('refused texts don’t use up the total for joining', async () => {
    const done = quiet();
    const handle = await portalWith(new SmsError(403, 21608));
    const codes: number[] = [];
    for (let i = 0; i < 40; i++)
      codes.push(
        (
          await handle(
            new Request('https://www.fx4logistics.com/api/portal?op=code-send', {
              method: 'POST',
              headers: { 'x-fx4-portal': '1', 'content-type': 'application/json', 'x-forwarded-for': `198.51.100.${i}` },
              body: JSON.stringify({ name: 'Ray Driver', phone: `(503) 555-${2000 + i}` }),
            }),
          )
        ).status,
      );
    done();
    expect(codes.every((c) => c === 502)).toBe(true);
  });

  it('logs Twilio’s status and code, never the number, and asks to try again', async () => {
    errors.length = 0;
    const done = quiet();
    const r = await join(await portalWith(new SmsError(401, 20003)));
    done();
    expect(r.status).toBe(502);
    expect(errors.join('\n')).toContain('Twilio 401 error 20003');
    expect(errors.join('\n')).not.toMatch(/555|0199/);
  });
});

describe('when the database is waking up', () => {
  const asleep = () =>
    new Error(
      'Server error (HTTP status 500): {"message":"The endpoint is taking longer than expected to become active. Please wait a moment and try again.","neon:retryable":true}',
    );
  const noWait = async () => {};

  it('waits and tries again until it answers', async () => {
    let calls = 0;
    const r = await whileWaking(async () => {
      calls++;
      if (calls < 3) throw asleep();
      return 'ok';
    }, noWait);
    expect(r).toBe('ok');
    expect(calls).toBe(3);
  });

  it('gives up after 3 more tries', async () => {
    let calls = 0;
    const run = whileWaking(async () => {
      calls++;
      throw asleep();
    }, noWait);
    await expect(run).rejects.toThrow(/become active/);
    expect(calls).toBe(4);
  });

  it('never retries any other error', async () => {
    let calls = 0;
    const run = whileWaking(async () => {
      calls++;
      throw new Error('duplicate key value violates unique constraint');
    }, noWait);
    await expect(run).rejects.toThrow(/duplicate key/);
    expect(calls).toBe(1);
  });
});
