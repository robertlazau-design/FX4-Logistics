// The portal server against a real Postgres (PGlite, in memory), with fake text codes, Google
// sign-in, photo storage and email. Run: npm test
import { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPortal, e164, looksLikeACode, missingConfig, photosOn, type Deps } from '../api/portal';
import type { State, StateReply } from '../src/portal/types';

const SECRET = 'x'.repeat(40);
let now = Date.UTC(2026, 10, 24, 17, 0);
let handle: (r: Request) => Promise<Response>;
let texts: string[];
let mails: { subject: string; text: string }[];
let files: Map<string, { body: ArrayBuffer; type: string }>;

beforeEach(async () => {
  const pg = new PGlite();
  texts = [];
  mails = [];
  files = new Map();
  const deps: Deps = {
    db: { q: async (text, params = []) => (await pg.query(text, params as unknown[])).rows as Record<string, unknown>[] },
    env: { SESSION_SECRET: SECRET, OFFICE_EMAILS: 'daniel@fx4logistics.com, David@fx4logistics.com', GOOGLE_CLIENT_ID: 'test' },
    sms: { send: async (to) => void texts.push(to), check: async (_to, code) => code === '123456' },
    google: { verify: async (c) => (c.startsWith('ok:') ? { email: c.slice(3) } : null) },
    files: {
      put: async (path, body, type) => void files.set(path, { body, type }),
      get: async (path) => {
        const f = files.get(path);
        return f ? { stream: new Blob([f.body]).stream(), type: f.type } : null;
      },
    },
    mail: { send: async (subject, text) => void mails.push({ subject, text }) },
    now: () => now,
  };
  handle = createPortal(deps);
});

const cookieOf = (r: Response) => (r.headers.get('set-cookie') ?? '').split(';')[0];
async function post(op: string, body: unknown, cookie = '', headers: Record<string, string> = { 'x-fx4-portal': '1', 'content-type': 'application/json' }) {
  return handle(new Request(`https://www.fx4logistics.com/api/portal?op=${op}`, { method: 'POST', headers: { ...headers, cookie }, body: JSON.stringify(body) }));
}
async function get(query: string, cookie = '') {
  return handle(new Request(`https://www.fx4logistics.com/api/portal?${query}`, { headers: { cookie } }));
}
async function state(cookie = '') {
  const r = await get('op=state', cookie);
  expect(r.status).toBe(200);
  return (await r.json()) as Extract<StateReply, { mode: 'live' }>;
}
async function office(email = 'daniel@fx4logistics.com') {
  const r = await post('office-signin', { credential: `ok:${email}` });
  expect(r.status).toBe(200);
  return cookieOf(r);
}
const phoneOf = new Map<string, string>();
async function addDriver(o: string, name = 'Sam Driver', phone = '(503) 555-0101', listed = false) {
  const r = await post('person-save', { name, role: 'driver', title: 'Class A driver', phone, listed }, o);
  expect(r.status).toBe(200);
  const id = ((await r.json()) as { id: string }).id;
  phoneOf.set(id, phone);
  return id;
}
// Signs a phone in with the number the office has for that person (a person id or a number).
async function driver(who = '(503) 555-0101') {
  const phone = phoneOf.get(who) ?? who;
  expect((await post('code-send', { phone })).status).toBe(200);
  const r = await post('code-check', { phone, code: '123456' });
  expect(r.status).toBe(200);
  return cookieOf(r);
}
async function addUnit(o: string, id = '101', kind = 'truck') {
  const r = await post('unit-save', { id, isNew: true, label: `Truck ${id}`, kind, lock: { what: 'Truck keys', how: 'Ask David where the keys are.' }, guides: ['pre-trip'], specs: [{ k: 'Plate' }] }, o);
  expect(r.status).toBe(200);
}

describe('switching on', () => {
  it('stays the demo until the database and session secret are set', () => {
    expect(missingConfig({})).toEqual(['DATABASE_URL', 'SESSION_SECRET']);
    expect(missingConfig({ DATABASE_URL: 'postgres://x', SESSION_SECRET: 'short' })).toEqual(['SESSION_SECRET']);
    expect(missingConfig({ DATABASE_URL: 'postgres://x', SESSION_SECRET: SECRET })).toEqual([]);
  });
  it('turns photos on for a Blob store connected either way', () => {
    expect(photosOn({})).toBe(false);
    expect(photosOn({ BLOB_STORE_ID: 'store_abc' })).toBe(true); // connected the current way (OIDC)
    expect(photosOn({ BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_x' })).toBe(true); // an older static token
    expect(photosOn({ BLOB_STORE_ID: ' ' })).toBe(false);
  });
  it('normalizes US cell numbers', () => {
    expect(e164('(503) 555-0101')).toBe('+15035550101');
    expect(e164('1 503 555 0101')).toBe('+15035550101');
    expect(() => e164('555-0101')).toThrow();
  });
});

describe('office sign-in', () => {
  it('lets in only the office list', async () => {
    expect((await post('office-signin', { credential: 'ok:david@fx4logistics.com' })).status).toBe(200);
    expect((await post('office-signin', { credential: 'ok:someone@gmail.com' })).status).toBe(403);
    expect((await post('office-signin', { credential: 'bad' })).status).toBe(401);
    const s = await state(await office());
    expect(s.session).toEqual({ kind: 'office', email: 'daniel@fx4logistics.com' });
  });
  it('refuses requests without the portal header', async () => {
    const o = await office();
    expect((await post('post', { title: 'Hi' }, o, { 'content-type': 'application/json' })).status).toBe(403);
  });
});

describe('driver sign-in', () => {
  it('shows a signed-out phone nothing: no names, units, rules or answers', async () => {
    const o = await office();
    await addDriver(o);
    await addUnit(o);
    expect((await post('answer', { key: 'guide.accident', mode: 'keep' }, o)).status).toBe(200);
    const open = await state();
    expect(open.session.kind).toBe('none');
    expect(open.state).toMatchObject({ me: null, people: [], units: [], rules: [], posts: [], reports: [], answers: {} });
  });
  it('signs in by cell number: texts a code, checks it and remembers the phone', async () => {
    const o = await office();
    const sam = await addDriver(o);
    const sent = await post('code-send', { phone: '503.555.0101' });
    expect(sent.status).toBe(200);
    expect(await sent.json()).toEqual({ ok: true, last2: '01' });
    expect(texts).toEqual(['+15035550101']);
    expect((await post('code-check', { phone: '(503) 555-0101', code: '000000' })).status).toBe(400);
    const r = await post('code-check', { phone: '(503) 555-0101', code: '123456' });
    expect(await r.json()).toEqual({ ok: true, waiting: false });
    const c = cookieOf(r);
    expect(c).toMatch(/^__Host-fx4p=/);
    const s = await state(c);
    expect(s.session).toEqual({ kind: 'driver', person: sam });
    expect(s.state.me).toBe(sam);
  });
  it('answers the same for a number on the list and one that isn’t', async () => {
    await addDriver(await office());
    const on = await post('code-send', { phone: '(503) 555-0101' });
    const off = await post('code-send', { phone: '(503) 555-0177' });
    expect([on.status, off.status]).toEqual([200, 200]);
    expect(Object.keys(await on.json())).toEqual(Object.keys(await off.json()));
  });
  it('sends the office’s own numbers to the office side', async () => {
    const o = await office();
    expect((await post('person-save', { name: 'Daniel', role: 'owner', title: 'Owner', phone: '(503) 555-0150', listed: true }, o)).status).toBe(200);
    expect((await post('code-send', { phone: '(503) 555-0150' })).status).toBe(200);
    const r = await post('code-check', { phone: '(503) 555-0150', code: '123456' });
    expect(r.status).toBe(400);
    expect(((await r.json()) as { error: string }).error).toMatch(/office side/);
  });
  it('limits how many codes go to one number', async () => {
    await addDriver(await office());
    for (let i = 0; i < 3; i++) expect((await post('code-send', { phone: '(503) 555-0101' })).status).toBe(200);
    expect((await post('code-send', { phone: '(503) 555-0101' })).status).toBe(429);
    now += 16 * 60_000;
    expect((await post('code-send', { phone: '(503) 555-0101' })).status).toBe(200);
  });
  it('switching a phone off signs it out', async () => {
    const o = await office();
    const sam = await addDriver(o);
    const c = await driver();
    expect((await state(o)).state.devices).toHaveLength(1);
    expect((await post('phone-off', { person: sam }, o)).status).toBe(200);
    expect((await state(c)).session.kind).toBe('none');
  });
  it('leaving FX4 switches off their phones, and their number no longer signs in', async () => {
    const o = await office();
    const sam = await addDriver(o);
    const c = await driver();
    expect((await post('person-save', { id: sam, name: 'Sam Driver', role: 'driver', title: '', phone: '(503) 555-0101', active: false }, o)).status).toBe(200);
    expect((await state(c)).session.kind).toBe('none');
    expect(await (await post('code-check', { phone: '(503) 555-0101', code: '123456' })).json()).toMatchObject({ needName: true });
    expect((await state(o)).state.people[0].active).toBe(false);
  });
});

describe('what each side may do', () => {
  it('keeps office actions with the office', async () => {
    const o = await office();
    const sam = await addDriver(o);
    const c = await driver(sam);
    await addUnit(o);
    for (const [op, body] of [
      ['post', { title: 'Hi' }],
      ['person-save', { name: 'X', role: 'driver' }],
      ['phone-off', { person: sam }],
      ['rule-save', { title: 'T', points: ['p'] }],
    ] as const)
      expect((await post(op, body, c)).status).toBe(403);
    expect((await post('report', { unit: '101', kind: 'Defect', text: 'Marker light out' })).status).toBe(401);
    expect((await get('op=export&what=reports', c)).status).toBe(403);
  });
  it('shows drivers only listed numbers, open everyday problems and their own records', async () => {
    const o = await office();
    const sam = await addDriver(o, 'Sam Driver', '(503) 555-0101', true);
    const lee = await addDriver(o, 'Lee Driver', '(503) 555-0102', false);
    await addUnit(o);
    const cs = await driver(sam);
    const cl = await driver(lee);
    await post('report', { unit: '101', kind: 'Defect', text: 'Right rear marker light is out.' }, cl);
    await post('report', { unit: '101', kind: 'Crash', text: 'Backed into a post.', crash: { place: 'Gresham', state: 'or', hurt: 0, deaths: 0, towed: 'No', hazmat: false, police: '' } }, cl);
    const s = (await state(cs)).state;
    expect(s.people.find((p) => p.id === sam)?.phone).toBe('(503) 555-0101');
    expect(s.people.find((p) => p.id === lee)?.phone).toBeUndefined();
    expect(s.reports.map((r) => r.kind)).toEqual(['Defect']);
    expect(s.reports[0].photoIds).toBeUndefined();
    const mine = (await state(cl)).state;
    expect(mine.reports.map((r) => r.kind).sort()).toEqual(['Crash', 'Defect']);
    expect(mine.reports.find((r) => r.kind === 'Crash')?.crash?.state).toBe('OR');
  });
});

describe('reports, photos and alerts', () => {
  it('saves a report, its photos and emails the office for urgent ones', async () => {
    const o = await office();
    const sam = await addDriver(o);
    const lee = await addDriver(o, 'Lee Driver', '(503) 555-0102');
    await addUnit(o);
    const c = await driver(sam);
    expect((await post('report', { unit: '101', kind: 'Defect', text: 'ok' }, c)).status).toBe(400);
    const r = await post('report', { unit: '101', kind: 'Defect', text: 'Air leak at the glad hands.', urgent: true }, c);
    expect(r.status).toBe(200);
    const { id } = (await r.json()) as { id: string };
    expect(mails).toHaveLength(1);
    expect(mails[0].subject).toContain('Urgent');
    expect(mails[0].text).toContain('Sam Driver');

    const up = await handle(new Request(`https://www.fx4logistics.com/api/portal?op=photo&report=${id}`, { method: 'POST', headers: { cookie: c, 'x-fx4-portal': '1', 'content-type': 'image/jpeg' }, body: new Uint8Array([1, 2, 3]) }));
    expect(up.status).toBe(200);
    const photo = ((await up.json()) as { id: string }).id;
    expect((await state(c)).state.reports[0].photoIds).toEqual([photo]);
    expect((await get(`op=photo&id=${photo}`, c)).status).toBe(200);
    expect((await get(`op=photo&id=${photo}`, await driver(lee))).status).toBe(403);
    const view = await get(`op=photo&id=${photo}`, o);
    expect(view.headers.get('content-type')).toBe('image/jpeg');
    expect(new Uint8Array(await view.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));

    expect((await post('status', { id, status: 'In the shop' }, o)).status).toBe(200);
    expect((await state(o)).state.reports[0].status).toBe('In the shop');
    now += 2 * 86_400_000;
    const late = await handle(new Request(`https://www.fx4logistics.com/api/portal?op=photo&report=${id}`, { method: 'POST', headers: { cookie: c, 'x-fx4-portal': '1', 'content-type': 'image/jpeg' }, body: new Uint8Array([4]) }));
    expect(late.status).toBe(403);
  });
  it('keeps the crash register and inspection sign-off fields', async () => {
    const o = await office();
    const sam = await addDriver(o);
    await addUnit(o);
    const c = await driver(sam);
    const bad = await post('report', { unit: '101', kind: 'Roadside inspection', text: 'One violation.', roadside: { place: 'Port of entry', state: 'OR' } }, c);
    expect(bad.status).toBe(400);
    const r = await post('report', { unit: '101', kind: 'Roadside inspection', text: 'One violation.', roadside: { place: 'Port of entry', state: 'OR', result: 'Violations' } }, c);
    const { id } = (await r.json()) as { id: string };
    expect((await post('certify', { id }, o)).status).toBe(200);
    expect((await state(o)).state.reports[0].roadside?.certified).toBe(now);
    const csv = await (await get('op=export&what=inspections', o)).text();
    expect(csv.split('\r\n')[0]).toContain('Repairs signed off');
    expect(csv).toContain('Port of entry');
  });
  it('lets the office type up a problem a driver phoned in, under the driver’s name', async () => {
    const o = await office();
    const sam = await addDriver(o);
    await addUnit(o);
    expect((await post('report', { unit: '101', kind: 'Breakdown', text: 'Flat on the steer tire.' }, o)).status).toBe(400);
    const r = await post('report', { unit: '101', kind: 'Breakdown', text: 'Flat on the steer tire.', urgent: true, by: sam }, o);
    expect(r.status).toBe(200);
    const { id } = (await r.json()) as { id: string };
    expect((await state(o)).state.reports[0]).toMatchObject({ id, by: sam, phoned: true, loggedBy: 'daniel@fx4logistics.com', urgent: true });
    expect(mails[0].text).toContain('Sam Driver (phoned in; typed up by daniel@fx4logistics.com)');
    // the photos the driver texted can go on it too
    const up = await handle(new Request(`https://www.fx4logistics.com/api/portal?op=photo&report=${id}`, { method: 'POST', headers: { cookie: o, 'x-fx4-portal': '1', 'content-type': 'image/jpeg' }, body: new Uint8Array([1]) }));
    expect(up.status).toBe(200);
    // the driver sees it as theirs, marked phoned in, without the office's address
    const mine = (await state(await driver(sam))).state.reports.find((x) => x.id === id)!;
    expect(mine.phoned).toBe(true);
    expect(mine.loggedBy).toBeUndefined();
    const csv = await (await get('op=export&what=reports', o)).text();
    expect(csv.split('\r\n')[0]).toContain('Phoned in, typed by');
    expect(csv).toContain('daniel@fx4logistics.com');
  });
  it('logs phoned-in problems only for people on the list, and drivers only in their own name', async () => {
    const o = await office();
    const sam = await addDriver(o);
    const lee = await addDriver(o, 'Lee Driver', '(503) 555-0102');
    await addUnit(o);
    const c = await driver(sam);
    expect((await post('report', { unit: '101', kind: 'Defect', text: 'Marker light out.', by: lee }, c)).status).toBe(200);
    const theirs = (await state(o)).state.reports[0];
    expect(theirs.by).toBe(sam);
    expect(theirs.phoned).toBeUndefined();
    expect((await post('person-save', { id: lee, name: 'Lee Driver', role: 'driver', title: '', phone: '(503) 555-0102', active: false }, o)).status).toBe(200);
    expect((await post('report', { unit: '101', kind: 'Defect', text: 'Marker light out.', by: lee }, o)).status).toBe(400);
  });
  it('keeps spreadsheet formulas out of exports', async () => {
    const o = await office();
    const sam = await addDriver(o);
    await addUnit(o);
    await post('report', { unit: '101', kind: 'Other', text: '=HYPERLINK("x")' }, await driver(sam));
    const csv = await (await get('op=export&what=reports', o)).text();
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe('rules and sign-offs', () => {
  it('a new version means everyone signs again', async () => {
    const o = await office();
    const sam = await addDriver(o);
    const c = await driver(sam);
    const r = await post('rule-save', { title: 'Lock codes and keys', points: ['Codes come by phone.'] }, o);
    const { rule } = (await r.json()) as { rule: string };
    expect((await post('sign', { rule }, c)).status).toBe(200);
    expect((await post('sign', { rule }, c)).status).toBe(200); // signing twice keeps one signature
    let s: State = (await state(c)).state;
    expect(s.signoffs).toHaveLength(1);
    expect((await post('rule-save', { rule, title: 'Lock codes and keys', points: ['Codes come by phone.', 'Never text a code.'] }, o)).status).toBe(400); // needs a note
    expect((await post('rule-save', { rule, title: 'Lock codes and keys', points: ['Codes come by phone.', 'Never text a code.'], note: 'Added: never text a code' }, o)).status).toBe(200);
    s = (await state(c)).state;
    expect(s.rules[0].points).toHaveLength(2);
    expect(s.versions.map((v) => v.version)).toEqual([1, 2]);
    expect(s.signoffs.map((x) => x.version)).toEqual([1]);
  });
});

describe('units', () => {
  it('refuses a lock code in a unit’s lock note, but not a phone number', async () => {
    expect(looksLikeACode('Padlock. The code is 4521.')).toBe(true);
    expect(looksLikeACode('Call David at (503) 555-0101 for the code.')).toBe(false);
    const o = await office();
    const r = await post('unit-save', { id: '203', label: 'Dry van 203', kind: 'dryvan', lock: { what: 'Padlock', how: 'Combo 4521' }, guides: [], specs: [] }, o);
    expect(r.status).toBe(400);
  });
});

describe('asking to join', () => {
  // A new number: the code, then their name with the pass the code check gave back.
  const join = async (name = 'Ray New', phone = '(503) 555-0199', listed = false, headers?: Record<string, string>) => {
    expect((await post('code-send', { phone }, '', headers)).status).toBe(200);
    const checked = await post('code-check', { phone, code: '123456' });
    expect(checked.status).toBe(200);
    const c = (await checked.json()) as { needName?: boolean; pass?: string; waiting?: boolean };
    if (!c.needName) return { cookie: cookieOf(checked), body: c as { waiting: boolean } };
    const r = await post('join', { pass: c.pass, name, listed });
    expect(r.status).toBe(200);
    return { cookie: cookieOf(r), body: (await r.json()) as { waiting: boolean } };
  };

  it('waits for the office’s OK, then lets them in', async () => {
    const { cookie, body } = await join('Ray New', '(503) 555-0199', true);
    expect(body.waiting).toBe(true);
    expect(texts).toEqual(['+15035550199']);
    expect(mails[0].subject).toContain('Ray New asked to join');
    let s = await state(cookie);
    expect(s.session).toMatchObject({ kind: 'pending', name: 'Ray New' });
    expect(s.state).toMatchObject({ me: null, people: [], units: [], rules: [], answers: {} }); // nothing until the office's OK
    expect((await post('report', { unit: '101', kind: 'Defect', text: 'Marker light out' }, cookie)).status).toBe(403);
    expect((await post('feedback', { guide: 'tandems', helped: true }, cookie)).status).toBe(403);

    const o = await office();
    const ray = (await state(o)).state.people.find((p) => p.pending)!;
    expect(ray).toMatchObject({ name: 'Ray New', pending: true, listed: true, phone: '(503) 555-0199' });
    expect((await post('join-ok', { person: ray.id }, cookie)).status).toBe(403);
    expect((await post('join-ok', { person: ray.id }, o)).status).toBe(200);
    expect((await post('join-ok', { person: ray.id }, o)).status).toBe(400);

    s = await state(cookie); // the same phone, now in
    expect(s.session).toEqual({ kind: 'driver', person: ray.id });
    expect(s.state.me).toBe(ray.id);
    expect(s.state.people.map((p) => p.name)).toEqual(['Ray New']);
    expect((await state()).state.people).toEqual([]);
  });

  it('turning someone down switches their phone off and keeps the row', async () => {
    const { cookie } = await join();
    const o = await office();
    const ray = (await state(o)).state.people[0];
    expect((await post('join-no', { person: ray.id }, o)).status).toBe(200);
    expect((await state(cookie)).session.kind).toBe('none');
    expect((await state(o)).state.people[0]).toMatchObject({ active: false, declined: true });
  });

  it('signs someone already on the list straight in with their number, no name asked', async () => {
    const o = await office();
    const sam = await addDriver(o, 'Sam Driver', '(503) 555-0101');
    const { cookie, body } = await join('Sam D', '503-555-0101');
    expect(body).toEqual({ ok: true, waiting: false });
    expect((await state(cookie)).session).toEqual({ kind: 'driver', person: sam });
    expect((await state(o)).state.people).toHaveLength(1); // no second Sam
    expect(mails).toHaveLength(0);
  });

  it('a waiting driver on a new phone stays one request', async () => {
    await join();
    now += 20 * 60_000;
    const again = await join();
    expect(again.body.waiting).toBe(true);
    expect((await state(await office())).state.people).toHaveLength(1);
  });

  it('checks the code, the name and the pass, and limits the texts', async () => {
    expect((await post('code-send', { phone: '555-0199' })).status).toBe(400);
    for (let i = 0; i < 3; i++) expect((await post('code-send', { phone: '(503) 555-0199' })).status).toBe(200);
    expect((await post('code-send', { phone: '(503) 555-0199' })).status).toBe(429);
    expect((await post('code-check', { phone: '(503) 555-0199', code: '000000' })).status).toBe(400);
    const { pass } = (await (await post('code-check', { phone: '(503) 555-0199', code: '123456' })).json()) as { pass: string };
    expect((await post('join', { pass, name: 'R' })).status).toBe(400); // name too short
    expect((await post('join', { pass: 'made-up-pass-1234', name: 'Ray New' })).status).toBe(400);
    const checked = await post('code-check', { phone: '(503) 555-0199', code: '123456' });
    expect(checked.headers.get('set-cookie')).toBeNull(); // not on the list: no sign-in until the name is in
    now += 21 * 60_000;
    expect((await post('join', { pass, name: 'Ray New' })).status).toBe(400); // the pass ran out
    expect((await state(await office())).state.people).toEqual([]);
  });
  it('a session cookie can’t stand in for the pass', async () => {
    const o = await office();
    await addDriver(o);
    const c = await driver();
    const forged = c.split('=').slice(1).join('=');
    expect((await post('join', { pass: forged, name: 'Ray New' })).status).toBe(400);
  });

  it('caps how many join texts go out in total, from any network', async () => {
    const from = (i: number) => ({ 'x-fx4-portal': '1', 'content-type': 'application/json', 'x-forwarded-for': `203.0.113.${i}` });
    const phone = (i: number) => `(503) 555-${String(1000 + i)}`;
    for (let i = 0; i < 30; i++) expect((await post('code-send', { phone: phone(i) }, '', from(i))).status).toBe(200);
    const r = await post('code-send', { phone: phone(30) }, '', from(30));
    expect(r.status).toBe(429);
    expect(((await r.json()) as { error: string }).error).toMatch(/Lots of codes/);
    await addDriver(await office(), 'Sam Driver', '(503) 555-0101');
    expect((await post('code-send', { phone: '(503) 555-0101' }, '', from(99))).status).toBe(200); // drivers on the list still get theirs
    now += 61 * 60_000;
    expect((await post('code-send', { phone: phone(31) }, '', from(31))).status).toBe(200);
  });

  it('keeps a name on one line, in the list and in the email', async () => {
    const { cookie } = await join('Ray\r\nBcc: someone@example.com\tNew', '(503) 555-0198');
    expect(cookie).toBeTruthy();
    const ray = (await state(await office())).state.people[0];
    expect(ray.name).toBe('Ray Bcc: someone@example.com New');
    expect(mails[0].subject).not.toMatch(/[\r\n\t]/);
    await post('code-send', { phone: '(503) 555-0197' });
    const { pass } = (await (await post('code-check', { phone: '(503) 555-0197', code: '123456' })).json()) as { pass: string };
    expect((await post('join', { pass, name: '\n\n\n' })).status).toBe(400);
  });

  it('caps how many can wait at once', async () => {
    for (let i = 0; i < 25; i++) await join(`Person ${i}`, `(503) 555-${String(1000 + i)}`, false, { 'x-fx4-portal': '1', 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${i}` });
    expect((await post('code-send', { phone: '(503) 555-2000' })).status).toBe(200);
    const { pass } = (await (await post('code-check', { phone: '(503) 555-2000', code: '123456' })).json()) as { pass: string };
    const r = await post('join', { pass, name: 'One more' });
    expect(r.status).toBe(429);
  });
});

describe('units drivers add', () => {
  it('adds a unit with the usual lock and guides, shown as new until the office checks it', async () => {
    const o = await office();
    const sam = await addDriver(o);
    const c = await driver(sam);
    expect((await post('unit-add', { id: '305', kind: 'dryvan' })).status).toBe(401);
    expect((await post('unit-add', { id: '3 05', kind: 'dryvan' }, c)).status).toBe(400);
    expect((await post('unit-add', { id: '305', kind: 'dryvan' }, c)).status).toBe(200);
    expect((await post('unit-add', { id: '305', kind: 'flatbed' }, c)).status).toBe(409);
    const u = (await state(c)).state.units[0];
    expect(u).toMatchObject({ id: '305', label: 'Dry van 305', kind: 'dryvan', checked: false, addedBy: sam, lock: { what: 'Padlock on the rear doors' } });
    expect(u.guides).toContain('tandems');
    expect(u.specs.every((x) => !x.v)).toBe(true);
    // A report on it works right away.
    expect((await post('report', { unit: '305', kind: 'Defect', text: 'Door seal torn.' }, c)).status).toBe(200);

    expect((await post('unit-ok', { id: '305' }, c)).status).toBe(403);
    expect((await post('unit-ok', { id: '305' }, o)).status).toBe(200);
    expect((await state(o)).state.units[0].checked).toBeUndefined();
  });

  it('the office saving a unit checks it', async () => {
    const o = await office();
    const c = await driver(await addDriver(o));
    await post('unit-add', { id: '102', kind: 'truck' }, c);
    await post('unit-save', { id: '102', label: 'Truck 102', kind: 'truck', lock: { what: 'Truck keys', how: 'Ask David.' }, guides: ['pre-trip'], specs: [{ k: 'Plate', v: 'ABC123' }] }, o);
    expect((await state(c)).state.units[0]).toMatchObject({ id: '102', specs: [{ k: 'Plate', v: 'ABC123' }] });
    expect((await state(c)).state.units[0].checked).toBeUndefined();
  });

  it('starts units the same way as the office form', async () => {
    const { UNIT_START } = await import('../api/portal');
    const { UNIT_DEFAULTS } = await import('../src/portal/data');
    for (const k of Object.keys(UNIT_DEFAULTS) as (keyof typeof UNIT_DEFAULTS)[]) expect(UNIT_START[k]).toEqual(UNIT_DEFAULTS[k]);
  });
});

describe('FX4’s answers', () => {
  it('the office keeps or changes an answer; drivers see it, signed-out phones don’t', async () => {
    const o = await office();
    const c = await driver(await addDriver(o));
    expect((await post('answer', { key: 'guide.accident', mode: 'keep' }, c)).status).toBe(403);
    expect((await post('answer', { key: 'guide.accident', mode: 'keep' }, o)).status).toBe(200);
    expect((await post('answer', { key: 'guide.receipts.send-it-in', mode: 'change', text: 'Every Friday, with your paycheck.' }, o)).status).toBe(200);
    expect((await post('answer', { key: 'start.yard', mode: 'change', text: 'Gate code is 4521' }, o)).status).toBe(400);
    expect((await post('answer', { key: 'Bad Key!', mode: 'keep' }, o)).status).toBe(400);
    let a = (await state(c)).state.answers!;
    expect(a['guide.accident']).toMatchObject({ mode: 'keep', by: 'office:daniel@fx4logistics.com' });
    expect(a['guide.receipts.send-it-in']).toMatchObject({ mode: 'change', text: 'Every Friday, with your paycheck.' });
    expect((await state()).state.answers).toEqual({});
    expect((await post('answer', { key: 'guide.accident', mode: 'reset' }, o)).status).toBe(200);
    a = (await state(o)).state.answers!;
    expect(a['guide.accident']).toBeUndefined();
  });
});
