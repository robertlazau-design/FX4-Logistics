// The screens a driver uses: home, signing in on this phone, asking to join, trailer and truck
// pages (and adding one that isn't on the list), report a problem, the team list and
// announcements. A driver signs in once per phone with a code texted to the number the office has
// for them; someone not on the list yet asks to join and waits for the office's OK. There are no
// passwords.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { TrailerArt } from '../components/Graphics';
import { OFFICE } from './data';
import { GUIDES, guideBySlug } from './guides';
import {
  INSPECTION_RESULTS,
  REPORT_KINDS,
  TOWED,
  UNIT_KINDS,
  actions,
  isListed,
  nameOf,
  personOf,
  photoUrl,
  toSign,
  unitOf,
  unseenPosts,
  useMeta,
  usePortal,
  when,
  type InspectionResult,
  type ReportKind,
  type State,
  type Towed,
  type Unit,
  type UnitKind,
} from './store';
import { START_STEPS } from './Start';
import { CallDavid, Icon, Page, Sample, Tbd } from './ui';
import { TourButton } from './Tour';

/* ---------- Signing in on this phone ---------- */

// Live, with nobody signed in on this phone: the screens that need the team's data ask for a
// sign-in first. Guides and the first-week page stay open to anyone with the link.
export function useLocked() {
  const m = useMeta();
  return m.mode === 'live' && (m.session.kind === 'none' || m.session.kind === 'pending');
}

// Where to go back to after signing in: the page that asked (a unit opened from its sticker, say).
const backTo = (state: unknown) => {
  const from = (state as { from?: string } | null)?.from;
  return from && from.startsWith('/portal') && !from.startsWith('/portal/me') ? from : '/portal';
};

export function NeedSignIn({ what }: { what: string }) {
  const m = useMeta();
  const here = useLocation().pathname;
  if (m.session.kind === 'pending')
    return (
      <div className="pt-card pt-form">
        <p>
          You’ll see {what} as soon as the office OKs you. The guides work now.
        </p>
        <Link className="pt-btn line block" to="/portal/me">
          Check if I’m in
        </Link>
      </div>
    );
  return (
    <div className="pt-card pt-form">
      <p>Sign in on this phone to see {what}. You do it once per phone, with a code we text you. No password.</p>
      <Link className="pt-btn block" to="/portal/me" state={{ from: here }}>
        Sign in
      </Link>
    </div>
  );
}

// Asked to join, checked by text, and waiting for Daniel or David to OK it.
function Waiting({ name }: { name: string }) {
  const m = useMeta();
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const live = m.mode === 'live';
  return (
    <Page title="Waiting for the office" back={{ to: '/portal', label: 'Home' }}>
      <div className="pt-card pt-done">
        <Icon name="check" size={32} />
        <p>
          Thanks{name ? `, ${name.split(' ')[0]}` : ''}. {live ? 'Your number checked out, and your request is with the office.' : 'Your request is on the office side of this browser.'} You’re in as soon as Daniel
          or David OKs it{live ? ', right here on this phone' : ''}.
        </p>
      </div>
      {live ? (
        <>
          <button
            className="pt-btn block"
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await actions.refresh();
              setBusy(false);
              setChecked(true);
            }}
          >
            {busy ? 'Checking…' : 'Check if I’m in'}
          </button>
          {checked && m.session.kind === 'pending' && (
            <p className="pt-fine" role="status">
              Not yet. Want it sooner? Call David.
            </p>
          )}
        </>
      ) : (
        <p className="pt-demo-code" role="note">
          <b>Demo:</b> open the office side (link in the yellow bar), OK the request on the Team list, then come back and pick your name.
        </p>
      )}
      <h2 className="pt-h2">While you wait</h2>
      <TourButton who="driver" label="Take the 2-minute tour" sub="A practice run. Nothing you tap is real." />
      <Link className="pt-btn line block" to="/portal/start">
        <Icon name="flag" /> Read your first week
      </Link>
      <CallDavid block />
      {live && (
        <button className="pt-btn line block" type="button" onClick={() => void actions.signOut()}>
          Cancel on this phone
        </button>
      )}
    </Page>
  );
}

// Not on the list: name and cell, then the texted code. The code proves the number is theirs; the
// office still OKs them. A number already on the list just signs that person in.
export function Join() {
  const m = useMeta();
  const live = m.mode === 'live';
  const nav = useNavigate();
  const after = backTo(useLocation().state);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [listed, setListed] = useState(false);
  const [sent, setSent] = useState<{ last2: string; code: string } | null>(null);
  const [entry, setEntry] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const digits = phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

  if (live && m.session.kind === 'pending') return <Waiting name={m.session.name} />;
  if (waiting) return <Waiting name={name} />;
  if (live && m.session.kind !== 'none')
    return (
      <Page title="You’re signed in" back={{ to: '/portal', label: 'Home' }}>
        <p>This phone is already signed in{m.session.kind === 'office' ? ' to the office side' : ''}.</p>
        <Link className="pt-btn block" to="/portal">
          Home
        </Link>
      </Page>
    );

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (name.trim().length < 2) return setErr('Add your first and last name.');
    if (digits.length !== 10) return setErr('Use your 10-digit cell number, like (503) 555-0101.');
    setErr('');
    setBusy(true);
    const r = await actions.joinSend(name.trim(), digits);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setEntry('');
    setSent({ last2: r.last2 ?? digits.slice(-2), code: live ? '' : newCode() });
  };
  const check = async (e: FormEvent) => {
    e.preventDefault();
    if (entry.length < 6) return setErr('Type all 6 numbers.');
    if (!live && entry !== sent?.code) return setErr('That code doesn’t match. Check the text, or send a new code.');
    setBusy(true);
    const r = await actions.joinCheck(name.trim(), digits, entry, listed);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    if (r.waiting) setWaiting(true);
    else nav(after);
  };

  if (sent)
    return (
      <Page title="Check it’s you" back={{ to: '/portal/me', label: 'Sign in' }}>
        <p className="pt-lede">
          We texted a 6-digit code to <b className="mono pt-nowrap">{masked(sent.last2)}</b>. Type it here.
        </p>
        {!live && (
          <p className="pt-demo-code" role="note">
            <b>Demo:</b> no text is sent. The code is <span className="mono">{sent.code}</span>.
          </p>
        )}
        <form className="pt-card pt-form" onSubmit={check} noValidate>
          <label htmlFor="pt-jcode">Code from the text</label>
          <input
            id="pt-jcode"
            className="pt-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={entry}
            onChange={(e) => {
              setEntry(e.target.value.replace(/\D/g, '').slice(0, 6));
              setErr('');
            }}
            aria-invalid={!!err}
          />
          {err && (
            <p className="pt-err" role="alert">
              {err}
            </p>
          )}
          <button className="pt-btn block" type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Send my request'}
          </button>
        </form>
        <div className="pt-row2">
          <button className="pt-btn line" type="button" disabled={busy} onClick={() => void send()}>
            Send a new code
          </button>
          <button className="pt-btn line" type="button" onClick={() => setSent(null)}>
            Fix my number
          </button>
        </div>
        {live && <p className="pt-fine">Codes come only when you ask for one. Message and data rates may apply.</p>}
      </Page>
    );

  return (
    <Page title="Ask to join" back={{ to: '/portal/me', label: 'Sign in' }}>
      <p className="pt-lede">Drive for FX4 but not on the list? Send your name and cell. We text a code to check the number, then Daniel or David OKs you. No password.</p>
      {live && !m.ready.sms && (
        <p className="pt-err" role="note">
          Text codes aren’t switched on yet. Call the office.
        </p>
      )}
      <form className="pt-card pt-form" onSubmit={send} noValidate>
        <label htmlFor="pt-jname">Your name</label>
        <input id="pt-jname" autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} />
        <label htmlFor="pt-jphone">Your cell number</label>
        <input id="pt-jphone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(503) 555-0101" value={phone} onChange={(e) => { setPhone(e.target.value); setErr(''); }} />
        <label className="pt-check">
          <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} />
          Show my number to the rest of the FX4 team
        </label>
        {err && (
          <p className="pt-err" role="alert">
            {err}
          </p>
        )}
        <button className="pt-btn block" type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Text me the code'}
        </button>
      </form>
      <p className="pt-fine">
        The code goes only to the number you type, and only when you ask. Message and data rates may apply. <Link to="/privacy">Privacy and texts</Link>
      </p>
    </Page>
  );
}

// Sign in on this phone: pick your name, then type the code texted to the number the office
// has for you. Once per phone, no password. In the demo nothing is texted: the code shows on
// screen. Daniel and David sign in on the office side instead.
const newCode = () => String(Math.floor(100000 + Math.random() * 900000));
const masked = (last2: string) => `(•••) •••-••${last2}`;
const last2Of = (p: { phone?: string; last2?: string }) => p.last2 ?? p.phone?.replace(/\D/g, '').slice(-2) ?? '';

export function WhoAmI() {
  const s = usePortal();
  const m = useMeta();
  const live = m.mode === 'live';
  const nav = useNavigate();
  const loc = useLocation();
  const after = backTo(loc.state);
  const [pick, setPick] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [entry, setEntry] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const me = personOf(s, s.me);
  const person = personOf(s, pick);
  const canText = person && !person.noPhone && (live ? !!person.last2 : !!person.phone);

  const choose = (id: string) => {
    setPick(id);
    setEntry('');
    setErr('');
    setSent(false);
    if (!live) setCode(newCode());
  };
  // Live: a code goes out only when the driver taps for one, so a mis-tap never texts anyone.
  const sendCode = async (id: string) => {
    setBusy(true);
    setErr('');
    const r = await actions.sendCode(id);
    setBusy(false);
    if (r.ok) {
      setSent(true);
      setEntry('');
    } else setErr(r.error);
  };

  if (live && m.session.kind === 'pending') return <Waiting name={m.session.name} />;

  if (live && m.session.kind === 'office')
    return (
      <Page title="Office side" back={{ to: '/portal/office', label: 'Office' }}>
        <div className="pt-card">
          <p className="pt-signed">
            <Icon name="check" size={20} /> Signed in to the office side as <b>{m.session.email}</b>.
          </p>
          <p className="pt-fine">Drivers sign in on their own phones. Sign out here if this isn’t your device.</p>
          <button className="pt-btn line block" type="button" onClick={() => void actions.signOut()}>
            Sign out
          </button>
        </div>
        <TourButton who="office" label="Show me how again" sub="The 3-minute practice run of the office side. Nothing you tap is real." />
        <TourButton who="driver" label="See the driver side" sub="The 2-minute practice run drivers get. Nothing you tap is real." className="pt-alert tour-cta quiet" />
      </Page>
    );

  if (person?.role === 'owner' || (person && !canText))
    return (
      <Page title="Sign in" back={{ to: '/portal', label: 'Home' }}>
        <div className="pt-card">
          <p>
            <b>{person.name}</b> {person.role === 'owner' ? 'signs in on the office side, with an office login.' : 'has no phone number on file yet, so the text code can’t be sent.'}
          </p>
          <p className="pt-fine">Not on the list, or your number changed? Call the office at <a href={OFFICE.tel}>{OFFICE.phone}</a>.</p>
          <button className="pt-btn line block" type="button" onClick={() => setPick(null)}>
            Pick a different name
          </button>
        </div>
      </Page>
    );

  if (person && canText) {
    const submit = async (e: FormEvent) => {
      e.preventDefault();
      if (entry.length < 6) return setErr('Type all 6 numbers.');
      if (!live) {
        if (entry !== code) return setErr('That code doesn’t match. Check the text, or send a new code.');
        actions.setMe(person.id);
        return nav(after);
      }
      setBusy(true);
      const r = await actions.checkCode(person.id, entry);
      setBusy(false);
      if (!r.ok) return setErr(r.error);
      nav(after);
    };
    if (live && !sent)
      return (
        <Page title="Check it’s you" back={{ to: '/portal', label: 'Home' }}>
          <p className="pt-lede">
            We’ll text a 6-digit code to <b className="mono pt-nowrap">{masked(last2Of(person))}</b>, the number the office has for {person.name}. You only do this once on this phone.
          </p>
          {err && (
            <p className="pt-err" role="alert">
              {err}
            </p>
          )}
          <button className="pt-btn block" type="button" disabled={busy} onClick={() => void sendCode(person.id)}>
            {busy ? 'Sending…' : 'Text me the code'}
          </button>
          <button className="pt-btn line block" type="button" onClick={() => setPick(null)}>
            Not {person.name}?
          </button>
          <p className="pt-fine">
            Wrong number? Call the office at <a href={OFFICE.tel}>{OFFICE.phone}</a>. Codes come only when you ask for one. Message and data rates may apply.
          </p>
        </Page>
      );
    return (
      <Page title="Check it’s you" back={{ to: '/portal', label: 'Home' }}>
        <p className="pt-lede">
          We texted a 6-digit code to <b className="mono pt-nowrap">{masked(last2Of(person))}</b>, the number the office has for {person.name}. Type it here. You only do this once on this phone.
        </p>
        {!live && (
          <p className="pt-demo-code" role="note">
            <b>Demo:</b> no text is sent. The code is <span className="mono">{code}</span>.
          </p>
        )}
        <form className="pt-card pt-form" onSubmit={submit} noValidate>
          <label htmlFor="pt-code">Code from the text</label>
          <input
            id="pt-code"
            className="pt-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={entry}
            onChange={(e) => {
              setEntry(e.target.value.replace(/\D/g, '').slice(0, 6));
              setErr('');
            }}
            aria-invalid={!!err}
            aria-describedby={err ? 'pt-code-err' : undefined}
          />
          {err && (
            <p className="pt-err" id="pt-code-err" role="alert">
              {err}
            </p>
          )}
          <button className="pt-btn block" type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Sign in on this phone'}
          </button>
        </form>
        <div className="pt-row2">
          <button className="pt-btn line" type="button" disabled={busy} onClick={() => (live ? void sendCode(person.id) : choose(person.id))}>
            Send a new code
          </button>
          <button className="pt-btn line" type="button" onClick={() => setPick(null)}>
            Not {person.name}?
          </button>
        </div>
        <p className="pt-fine">
          Wrong number? Call the office at <a href={OFFICE.tel}>{OFFICE.phone}</a>. They update it, then you try again.
          {live && ' Codes come only when you ask for one. Message and data rates may apply.'}
        </p>
      </Page>
    );
  }

  const names = s.people.filter((p) => p.id !== me?.id && p.role !== 'owner' && p.active !== false && !p.pending);

  return (
    <Page title={me ? 'Signed in' : 'Sign in'} back={{ to: '/portal', label: 'Home' }}>
      {me ? (
        <div className="pt-card">
          <p className="pt-signed">
            <Icon name="check" size={20} /> {me.name} is signed in on this phone.
          </p>
          {s.meAt && <p className="pt-fine">Checked by text code {when(s.meAt)}. It goes on the rules you sign and the problems you report.</p>}
          <button className="pt-btn line block" type="button" onClick={() => void actions.signOut()}>
            Sign out of this phone
          </button>
        </div>
      ) : names.length ? (
        <p className="pt-lede">Pick your name, then type the code we text you. Once per phone, no password. It goes on the rules you sign and the problems you report.</p>
      ) : (
        <p className="pt-lede">Nobody is on the list yet. Ask to join with your name and cell number: we text a code to check it, then the office OKs you.</p>
      )}
      {live && !m.ready.sms && !me && (
        <p className="pt-err" role="note">
          Text codes aren’t switched on yet. Call the office.
        </p>
      )}
      {err && !person && (
        <p className="pt-err" role="alert">
          {err}
        </p>
      )}
      {!(live && me) && (
        <>
          {me && <h2 className="pt-h2">Someone else using this phone?</h2>}
          <ul className="pt-names">
            {names.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => choose(p.id)}>
                  <span>
                    <b>{p.name}</b> {p.sample && <Sample />}
                    <small>{p.title}</small>
                  </span>
                  <Icon name="chevron" size={20} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {live && me && <p className="pt-fine">Someone else using this phone? Sign out first, then they sign in with their own code.</p>}
      {!(live && me) && (
        <Link className={names.length ? 'pt-btn line block' : 'pt-btn block'} to="/portal/join" state={loc.state}>
          Not on the list? Ask to join
        </Link>
      )}
      {me && (
        <>
          <h2 className="pt-h2">Help</h2>
          <TourButton who="driver" label="Show me how again" sub="The 2-minute practice run. Nothing you tap is real." />
          <Link className="pt-btn line block" to="/portal/start">
            <Icon name="flag" /> Your first week
          </Link>
        </>
      )}
      <p className="pt-fine">
        New number, or stuck? Call the office at <a href={OFFICE.tel}>{OFFICE.phone}</a>.
      </p>
    </Page>
  );
}

// Who a signature or a report comes from: the person signed in on this phone, or a way to sign in.
export function SignedInAs({ action }: { action: string }) {
  const s = usePortal();
  const m = useMeta();
  const here = useLocation().pathname;
  const me = personOf(s, s.me);
  if (m.mode === 'live' && m.session.kind === 'office')
    return <p className="pt-fine">You’re on the office side. Drivers do this from their own phones.</p>;
  if (m.mode === 'live' && m.session.kind === 'pending')
    return (
      <Link className="pt-btn line block" to="/portal/me">
        The office hasn’t OK’d you yet: check
      </Link>
    );
  return me ? (
    <p className="pt-signas-line">
      <Icon name="check" size={18} />
      <span>
        {action} as <b>{me.name}</b>, checked by text on this phone. <Link to="/portal/me">Not you?</Link>
      </span>
    </p>
  ) : (
    <Link className="pt-btn line block" to="/portal/me" state={{ from: here }}>
      Sign in first (once per phone)
    </Link>
  );
}

/* ---------- Home ---------- */

const BIG = [
  { to: '/portal/units', icon: 'qr', label: 'My truck or trailer', sub: 'Scan its sticker: lock, guides, specs' },
  { to: '/portal/guides/accident', icon: 'alert', label: 'After a crash', sub: 'Step by step', red: true },
  { to: '/portal/guides/breakdown', icon: 'wrench', label: 'Breakdown', sub: 'Get safe, call David', red: true },
  { to: '/portal/guides/inspection', icon: 'clipboard', label: 'Inspection stop', sub: 'What to hand over' },
  { to: '/portal/report', icon: 'camera', label: 'Report a problem', sub: 'With photos' },
] as const;

// The first time a driver is in on this phone, Home says hello and offers the tour and the
// first-week page, once. Any of its three buttons closes it for good on this phone.
const WELCOME = (id: string) => `fx4-portal-welcome-v1:${id}`;
function useWelcome(id: string | undefined, on: boolean) {
  const [closed, setClosed] = useState(false);
  const seen = useMemo(() => {
    if (!id || !on) return true;
    try {
      return localStorage.getItem(WELCOME(id)) === 'done';
    } catch {
      return true;
    }
  }, [id, on]);
  const done = () => {
    setClosed(true);
    try {
      if (id) localStorage.setItem(WELCOME(id), 'done');
    } catch {
      /* private browsing: it shows again next time, no harm */
    }
  };
  return [!seen && !closed, done] as const;
}

export function Home() {
  const s = usePortal();
  const m = useMeta();
  const live = m.mode === 'live';
  const pending = live && m.session.kind === 'pending';
  const office = live && m.session.kind === 'office';
  const me = personOf(s, s.me);
  const stranger = !me && !pending && !office;
  const sign = me ? toSign(s, me.id) : [];
  const news = unseenPosts(s);
  const [welcome, welcomed] = useWelcome(me?.id, live && !m.practice);
  const [q, setQ] = useState('');
  const hits = useMemo(() => search(q, s), [q, s]);
  return (
    <Page title={me ? `Hi, ${me.sample ? me.name : me.name.split(' ')[0]}` : 'FX4 Team'} kicker="FX4 team portal">
      {stranger && (
        <section className="pt-card pt-welcome" aria-labelledby="pt-welcome-h">
          <h2 id="pt-welcome-h">First time here?</h2>
          <p>Sign in once on this phone with a code we text you. No password. Not on the list yet? You can ask to join.</p>
          <Link className="pt-btn red block" to="/portal/me">
            Sign in or ask to join
          </Link>
          <TourButton who="driver" label="Take the 2-minute tour first" sub="A practice run. Nothing you tap is real." className="pt-alert tour-cta quiet" />
          <Link className="pt-welcome-more" to="/portal/start">
            What new drivers ask in their first week
          </Link>
        </section>
      )}

      {(pending || sign.length > 0 || news.length > 0) && (
        <div className="pt-alerts">
          {pending && (
            <Link className="pt-alert" to="/portal/me">
              <Icon name="users" />
              <span>
                <b>Waiting for the office’s OK</b>
                <small>Guides work now. Tap to check.</small>
              </span>
              <Icon name="chevron" size={20} />
            </Link>
          )}
          {sign.length > 0 && (
            <Link className="pt-alert red" to="/portal/rules">
              <Icon name="shield" />
              <span>
                <b>{sign.length === 1 ? '1 rule to sign' : `${sign.length} rules to sign`}</b>
                <small>{sign.map((r) => r.title).join(', ')}</small>
              </span>
              <Icon name="chevron" size={20} />
            </Link>
          )}
          {news.length > 0 && (
            <Link className="pt-alert" to="/portal/news">
              <Icon name="news" />
              <span>
                <b>{news.length === 1 ? '1 new announcement' : `${news.length} new announcements`}</b>
                <small>{news[0].title}</small>
              </span>
              <Icon name="chevron" size={20} />
            </Link>
          )}
        </div>
      )}

      {me && welcome && (
        <section className="pt-card pt-welcome" aria-labelledby="pt-welcome-h">
          <h2 id="pt-welcome-h">You’re in, {me.name.split(' ')[0]}.</h2>
          <p>First time? Take the 2-minute tour, or go through your first week one step at a time.</p>
          <div className="pt-row2">
            <TourButton who="driver" label="Take the tour" className="pt-btn red" plain onStart={welcomed} />
            <Link className="pt-btn line" to="/portal/start" onClick={welcomed}>
              Start your first week
            </Link>
          </div>
          <button className="pt-linkbtn" type="button" onClick={welcomed}>
            I’ve got it
          </button>
        </section>
      )}

      {pending && <TourButton who="driver" label="While you wait: take the 2-minute tour" sub="A practice run. Nothing you tap is real." />}

      <div className="pt-big">
        {BIG.map((b) => (
          <Link key={b.to} to={b.to} className={'red' in b ? 'pt-bigbtn red' : 'pt-bigbtn'}>
            <Icon name={b.icon} size={30} />
            <b>{b.label}</b>
            <small>{b.sub}</small>
          </Link>
        ))}
        <a className="pt-bigbtn navy" href={OFFICE.dispatchTel}>
          <Icon name="phone" size={30} />
          <b>Call {OFFICE.dispatcher}</b>
          <small>{OFFICE.dispatchPhone}</small>
        </a>
      </div>

      <div className="pt-search">
        <label htmlFor="pt-q">
          <Icon name="search" size={20} />
          <span className="sr">Search the portal</span>
        </label>
        <input id="pt-q" type="search" placeholder="Search: chains, tandems, lock…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {q.trim() && (
        <div className="pt-results" aria-live="polite">
          {hits.length === 0 ? (
            <p className="pt-fine">Nothing for “{q}”. Try another word, or call David.</p>
          ) : (
            <ul className="pt-list">
              {hits.map((h) => (
                <li key={h.to}>
                  <Link to={h.to}>
                    <span>
                      <b>{h.title}</b>
                      <small>{h.kind}</small>
                    </span>
                    <Icon name="chevron" size={20} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!stranger && !office && !welcome && (
        <div className="pt-row2">
          <Link className="pt-btn line" to="/portal/start">
            <Icon name="flag" /> Your first week
          </Link>
          <TourButton who="driver" label="Show me how" className="pt-btn line" plain />
        </div>
      )}
    </Page>
  );
}

function search(q: string, s: State) {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  const has = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(t));
  const start = START_STEPS.some((st) => has(st.title, st.text, st.daniel)) || has('new here start first week');
  return [
    ...GUIDES.filter((g) => has(g.title, g.summary, g.keywords, ...g.steps.flatMap((s) => [s.title, s.text]))).map((g) => ({ to: `/portal/guides/${g.slug}`, title: g.title, kind: 'Guide' })),
    ...(start ? [{ to: '/portal/start', title: 'New here? Start here', kind: 'First week' }] : []),
    ...s.units.filter((u) => has(u.label, u.kindLabel, u.id)).map((u) => ({ to: `/portal/unit/${u.id}`, title: u.label, kind: u.sample ? `${u.kindLabel} · sample` : u.kindLabel })),
    ...s.rules.filter((r) => has(r.title, ...r.points)).map((r) => ({ to: '/portal/rules', title: r.title, kind: 'Rule' })),
  ].slice(0, 8);
}

/* ---------- Trailers and trucks ---------- */

function UnitArt({ unit }: { unit: Unit }) {
  if (unit.kind === 'truck')
    return (
      <span className="pt-truck">
        <Icon name="truck" size={56} />
      </span>
    );
  return <TrailerArt kind={unit.kind} />;
}

// Signed in as a driver (or the demo): can add a truck or trailer that isn't on the list.
function useCanAdd() {
  const m = useMeta();
  return m.mode !== 'live' || m.session.kind === 'driver';
}

const newTag = (u: Unit) =>
  u.checked === false ? (
    <>
      {' · '}
      <span className="pt-tbd">New</span>
    </>
  ) : null;

export function AddUnit({ id: start = '', onAdded }: { id?: string; onAdded?: (id: string) => void }) {
  const nav = useNavigate();
  const [id, setId] = useState(start);
  const [kind, setKind] = useState<UnitKind | ''>('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n = id.trim();
    if (!/^[A-Za-z0-9-]{1,12}$/.test(n)) return setErr('Type the number painted on it: letters, numbers and dashes.');
    if (!kind) return setErr('Pick what it is.');
    setBusy(true);
    const r = await actions.addUnit(n, kind);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    if (onAdded) onAdded(n);
    else nav(`/portal/unit/${n}`);
  };
  return (
    <form className="pt-card pt-form" onSubmit={submit} noValidate>
      <div className="pt-two">
        <div>
          <label htmlFor="pt-au-id">Number painted on it</label>
          <input id="pt-au-id" autoCapitalize="characters" value={id} onChange={(e) => { setId(e.target.value); setErr(''); }} placeholder="201" />
        </div>
        <div>
          <label htmlFor="pt-au-kind">What is it?</label>
          <select id="pt-au-kind" value={kind} onChange={(e) => { setKind(e.target.value as UnitKind); setErr(''); }}>
            <option value="">Pick one</option>
            {UNIT_KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {err && (
        <p className="pt-err" role="alert">
          {err}
        </p>
      )}
      <button className="pt-btn block" type="submit" disabled={busy}>
        {busy ? 'Adding…' : 'Add it'}
      </button>
      <p className="pt-fine">It gets the usual lock note, guides and specs for its kind. The office checks it and fills in the rest.</p>
    </form>
  );
}

export function Units() {
  const s = usePortal();
  const locked = useLocked();
  const canAdd = useCanAdd();
  const [adding, setAdding] = useState(false);
  return (
    <Page title="My truck or trailer" back={{ to: '/portal', label: 'Home' }}>
      <div className="pt-card pt-how">
        <Icon name="qr" size={32} />
        <p>
          Open your phone’s camera and point it at the FX4 sticker: on the <b>landing-gear post</b> of a trailer, or <b>inside the driver’s door</b> of a truck. It opens that unit’s page.
        </p>
      </div>
      <h2 className="pt-h2">Or pick it here</h2>
      {locked && <NeedSignIn what="FX4’s trucks and trailers" />}
      {!locked && s.units.length === 0 && <p className="pt-fine">No trucks or trailers on the list yet.{canAdd ? ' Add yours below.' : ''}</p>}
      <ul className="pt-units">
        {s.units.map((u) => (
          <li key={u.id}>
            <Link to={`/portal/unit/${u.id}`}>
              <span className="pt-unit-art">
                <UnitArt unit={u} />
              </span>
              <span className="pt-unit-txt">
                <b>{u.label}</b>
                <small>
                  {u.kindLabel}
                  {u.sample && (
                    <>
                      {' · '}
                      <Sample />
                    </>
                  )}
                  {newTag(u)}
                </small>
              </span>
              <Icon name="chevron" size={20} />
            </Link>
          </li>
        ))}
      </ul>
      {canAdd && !locked && (
        <>
          <h2 className="pt-h2">Not on the list?</h2>
          {adding || s.units.length === 0 ? (
            <AddUnit />
          ) : (
            <button className="pt-btn line block" type="button" onClick={() => setAdding(true)}>
              <Icon name="truck" /> Add a truck or trailer
            </button>
          )}
        </>
      )}
    </Page>
  );
}

export function UnitPage() {
  const { id } = useParams();
  const s = usePortal();
  const office = useMeta().session.kind === 'office';
  const unit = unitOf(s, id);
  const locked = useLocked();
  const canAdd = useCanAdd();
  if (!unit && locked)
    return (
      <Page title={`Truck or trailer ${id ?? ''}`} back={{ to: '/portal/units', label: 'All trucks and trailers' }}>
        <NeedSignIn what="its lock, guides and specs" />
        <CallDavid block />
      </Page>
    );
  if (!unit)
    return (
      <Page title={canAdd ? `${id ?? ''} isn’t on the list yet` : 'Not on the list'} back={{ to: '/portal/units', label: 'All trucks and trailers' }}>
        {canAdd ? (
          <>
            <p>Is that the number painted on it? Add it, and the office checks it.</p>
            <AddUnit key={id} id={id} />
          </>
        ) : (
          <p>There’s no FX4 truck or trailer with that number. Try scanning the sticker again, or call David.</p>
        )}
        <CallDavid block />
      </Page>
    );
  const open = s.reports.filter((r) => r.unit === unit.id && r.status !== 'Fixed');
  const specs = office ? unit.specs : unit.specs.filter((x) => x.v);
  return (
    <Page
      title={unit.label}
      back={{ to: '/portal/units', label: 'All trucks and trailers' }}
      kicker={unit.sample ? <>{unit.kindLabel} · <Sample>Sample unit</Sample></> : unit.checked === false ? <>{unit.kindLabel} · <span className="pt-tbd">New: the office checks it</span></> : unit.kindLabel}
    >
      <div className="pt-unitart">
        <UnitArt unit={unit} />
      </div>

      <section className="pt-card pt-lock" aria-labelledby="pt-lock-h">
        <h2 id="pt-lock-h">
          <Icon name="lock" /> {unit.lock.what}
        </h2>
        <p>{unit.lock.how}</p>
        <CallDavid label={unit.kind === 'truck' ? `Call ${OFFICE.dispatcher}` : `Get the code from ${OFFICE.dispatcher}`} block />
        <p className="pt-fine">Codes are never written in the portal.</p>
      </section>

      <h2 className="pt-h2">Guides for this {unit.kind === 'truck' ? 'truck' : 'trailer'}</h2>
      <ul className="pt-list">
        {unit.guides.map((slug) => {
          const g = guideBySlug(slug);
          if (!g) return null;
          return (
            <li key={slug}>
              <Link to={`/portal/guides/${slug}`}>
                <Icon name={g.icon} />
                <span>
                  <b>{g.title}</b>
                  <small>{g.summary}</small>
                </span>
                <Icon name="chevron" size={20} />
              </Link>
            </li>
          );
        })}
      </ul>

      {office ? (
        <Link className="pt-btn red block" to="/portal/office/log" state={{ unit: unit.id }}>
          <Icon name="phone" /> Log a phoned-in problem with {unit.label}
        </Link>
      ) : (
        <Link className="pt-btn red block" to="/portal/report" state={{ unit: unit.id }}>
          <Icon name="camera" /> Report a problem with {unit.label}
        </Link>
      )}

      {open.length > 0 && (
        <>
          <h2 className="pt-h2">Open problems</h2>
          <ul className="pt-reports">
            {open.map((r) => (
              <li key={r.id}>
                <span className={`pt-status s-${r.status.replace(/\s/g, '').toLowerCase()}`}>{r.status}</span>
                <p>
                  <b>{r.kind}:</b> {r.text}
                </p>
                <small>
                  {nameOf(s, r.by)} · {when(r.at)}
                  {r.phoned ? ' · phoned in' : ''}
                </small>
                {/* Photos come only to the office and the driver who took them (the server decides). */}
                {r.photoIds && r.photoIds.length > 0 && (
                  <div className="pt-thumbs">
                    {r.photoIds.map((pid, i) => (
                      <a key={pid} href={photoUrl(pid)} target="_blank" rel="noreferrer">
                        <img src={photoUrl(pid)} alt={`Photo ${i + 1} of ${r.photoIds!.length}: ${r.kind.toLowerCase()} on ${unit.label}`} loading="lazy" />
                      </a>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Drivers see the specs the office has filled in; the office also sees what's left to fill in. */}
      {specs.length > 0 && (
        <>
          <h2 className="pt-h2">Specs</h2>
          <dl className="pt-sheet">
            {specs.map((x) => (
              <div key={x.k}>
                <dt>{x.k}</dt>
                <dd>{x.v ?? <Tbd />}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Page>
  );
}

/* ---------- Report a problem ---------- */

// `forOffice`: the office types up a problem a driver phoned in (/portal/office/log). It goes on
// the record under that person's name, marked as phoned in.
export function Report({ forOffice = false }: { forOffice?: boolean }) {
  const s = usePortal();
  const m = useMeta();
  const live = m.mode === 'live';
  const locked = useLocked();
  const location = useLocation();
  const pre = (location.state ?? {}) as { unit?: string; kind?: ReportKind; by?: string };
  const [caller, setCaller] = useState(pre.by ?? '');
  const by = forOffice ? caller : (s.me ?? '');
  const callers = s.people
    .filter((p) => p.active !== false && !p.pending && !p.declined)
    .sort((a, b) => Number(b.role === 'driver') - Number(a.role === 'driver') || a.name.localeCompare(b.name));
  const [busy, setBusy] = useState(false);
  const [photoNote, setPhotoNote] = useState('');
  const [unit, setUnit] = useState(pre.unit ?? '');
  const [newId, setNewId] = useState('');
  const [newKind, setNewKind] = useState<UnitKind | ''>('');
  const adding = unit === '__new';
  const [kind, setKind] = useState<ReportKind>(pre.kind ?? 'Defect');
  const [text, setText] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [err, setErr] = useState('');
  const [sentAt, setSentAt] = useState<number | null>(null);
  // Crash and roadside inspection details (the accident register and the 15-day sign-off)
  const [place, setPlace] = useState('');
  const [usState, setUsState] = useState('');
  const [hurt, setHurt] = useState('0');
  const [deaths, setDeaths] = useState('0');
  const [towed, setTowed] = useState<Towed | ''>('');
  const [hazmat, setHazmat] = useState(false);
  const [police, setPolice] = useState('');
  const [result, setResult] = useState<InspectionResult | ''>('');
  const crash = kind === 'Crash';
  const roadside = kind === 'Roadside inspection';
  const count = (v: string) => Math.max(0, Math.floor(Number(v)) || 0);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!by) return setErr(forOffice ? 'Pick who called it in.' : m.session.kind === 'pending' ? 'The office hasn’t OK’d you yet. Call David.' : 'Sign in first: tap Sign in at the top.');
    if (!unit) return setErr('Pick the truck or trailer.');
    if (adding && !/^[A-Za-z0-9-]{1,12}$/.test(newId.trim())) return setErr('Type the number painted on the truck or trailer.');
    if (adding && !newKind) return setErr('Say what the new unit is: tractor, flatbed, step deck or dry van.');
    if ((crash || roadside) && (!place.trim() || !usState.trim())) return setErr('Say the town and state where it happened.');
    if (crash && !towed) return setErr('Say whether any vehicle was towed away.');
    if (roadside && !result) return setErr('Pick the inspection result.');
    if (text.trim().length < 3) return setErr('Say what’s wrong in a few words.');
    setErr('');
    setBusy(true);
    let target = unit;
    if (adding) {
      target = newId.trim();
      const u = await actions.addUnit(target, newKind as UnitKind);
      if (!u.ok) {
        setBusy(false);
        return setErr(u.error);
      }
      setUnit(target);
    }
    const r = await actions.report(
      {
        unit: target,
        kind,
        text: text.trim(),
        urgent,
        crash: crash && towed ? { place: place.trim(), state: usState.trim().toUpperCase(), hurt: count(hurt), deaths: count(deaths), towed, hazmat, police: police.trim() } : undefined,
        roadside: roadside && result ? { place: place.trim(), state: usState.trim().toUpperCase(), result } : undefined,
        ...(forOffice ? { by } : {}),
      },
      files,
    );
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    const failed = 'photosFailed' in r ? (r.photosFailed ?? 0) : 0;
    setPhotoNote(failed ? `${failed === files.length ? 'The photos' : `${failed} of the photos`} didn’t go through. Text them to David.` : '');
    setSentAt(Date.now());
  };

  if (sentAt && forOffice)
    return (
      <Page title="Report saved" back={{ to: '/portal/office/maintenance', label: 'Problems' }}>
        <div className="pt-card pt-done">
          <Icon name="check" size={32} />
          <p>
            <b>{unitOf(s, unit)?.label}</b>: {kind.toLowerCase()} report saved for <b>{personOf(s, by)?.name}</b> at {when(sentAt)}, marked phoned in
            {urgent ? ' and urgent' : ''}. It’s on Problems{crash ? ' and the accident record' : roadside ? ' and the inspection record, with its 15-day deadline' : ''}.
          </p>
        </div>
        {photoNote && (
          <p className="pt-err" role="alert">
            {photoNote}
          </p>
        )}
        <div className="pt-row2">
          <button
            className="pt-btn line"
            type="button"
            onClick={() => {
              setSentAt(null);
              setCaller('');
              setText('');
              setFiles([]);
              setUrgent(false);
            }}
          >
            Log another
          </button>
          <Link className="pt-btn line" to="/portal/office/maintenance">
            Problems
          </Link>
        </div>
        <p className="pt-fine">
          {live ? (urgent || crash ? 'The usual alert email went out too.' : 'Drivers see it with the other open problems on that unit.') : m.practice ? 'Practice: nothing was sent.' : 'Demo: saved in this browser only.'}
        </p>
      </Page>
    );

  if (sentAt)
    return (
      <Page title="Report saved">
        <div className="pt-card pt-done">
          <Icon name="check" size={32} />
          <p>
            <b>{unitOf(s, unit)?.label}</b>: {kind.toLowerCase()} report saved at {when(sentAt)}
            {urgent ? ', marked urgent' : ''}. Daniel and David see it on their Problems list{crash ? ' and the accident record' : roadside ? ' and the inspection record, with its 15-day deadline' : ''}.
          </p>
        </div>
        {photoNote && (
          <p className="pt-err" role="alert">
            {photoNote}
          </p>
        )}
        {urgent && <CallDavid label="Urgent? Call David too" block />}
        <div className="pt-row2">
          <button
            className="pt-btn line"
            type="button"
            onClick={() => {
              setSentAt(null);
              setText('');
              setFiles([]);
              setUrgent(false);
            }}
          >
            Send another
          </button>
          <Link className="pt-btn line" to="/portal">
            Home
          </Link>
        </div>
        <p className="pt-fine">
          {live
            ? urgent || kind === 'Crash'
              ? 'The office sees it now, and Daniel gets an email.'
              : 'The office sees it now.'
            : m.practice
              ? 'Practice: nothing was sent. In the real portal, Daniel and David see it right away.'
              : 'Demo: nothing was sent. The report is saved in this browser only, and the office side on this same browser shows it. In the real portal, Daniel and David get it right away.'}
        </p>
      </Page>
    );

  // Someone who can't send a report yet gets the way in, not a form they'd fill for nothing.
  if (locked && !forOffice)
    return (
      <Page title="Report a problem" back={{ to: '/portal', label: 'Home' }}>
        <NeedSignIn what="the report form" />
        <CallDavid label="Can’t wait? Call David" block />
      </Page>
    );
  if (live && m.session.kind === 'office' && !forOffice)
    return (
      <Page title="Report a problem" back={{ to: '/portal/office', label: 'Office' }}>
        <p className="pt-lede">You’re signed in as the office. Drivers send reports from their own phones, and they land on your Problems list. If a driver phones one in, type it up for them.</p>
        <Link className="pt-btn red block" to="/portal/office/log" state={pre}>
          Log a phoned-in problem
        </Link>
        <Link className="pt-btn line block" to="/portal/office/maintenance">
          Open Problems
        </Link>
      </Page>
    );

  return (
    <Page title={forOffice ? 'Log a phoned-in problem' : 'Report a problem'} back={forOffice ? { to: '/portal/office/maintenance', label: 'Problems' } : { to: '/portal', label: 'Home' }}>
      <form className="pt-card pt-form" onSubmit={submit} noValidate>
        {forOffice ? (
          <>
            <p className="pt-fine pt-log-intro">For a problem a driver called in. It goes on the record under their name, marked “phoned in”, with who typed it.</p>
            <label htmlFor="pt-caller">Who called it in?</label>
            <select
              id="pt-caller"
              value={caller}
              onChange={(e) => {
                setCaller(e.target.value);
                setErr('');
              }}
            >
              <option value="">Pick one</option>
              {callers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.sample ? ' (sample)' : ''}
                </option>
              ))}
            </select>
          </>
        ) : (
          <SignedInAs action="Reporting" />
        )}

        <label htmlFor="pt-unit">Truck or trailer</label>
        <select id="pt-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="">Pick one</option>
          {s.units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
              {u.sample ? ' (sample)' : ''}
            </option>
          ))}
          {!forOffice && (!live || m.session.kind === 'driver') && <option value="__new">Not on the list: add it</option>}
        </select>
        {adding && (
          <div className="pt-two">
            <div>
              <label htmlFor="pt-newid">Number painted on it</label>
              <input id="pt-newid" autoCapitalize="characters" value={newId} onChange={(e) => setNewId(e.target.value)} placeholder="201" />
            </div>
            <div>
              <label htmlFor="pt-newkind">What is it?</label>
              <select id="pt-newkind" value={newKind} onChange={(e) => setNewKind(e.target.value as UnitKind)}>
                <option value="">Pick one</option>
                {UNIT_KINDS.map((k) => (
                  <option key={k.kind} value={k.kind}>
                    {k.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <fieldset className="pt-chips">
          <legend>Kind of problem</legend>
          {REPORT_KINDS.map((k) => (
            <label key={k} className={k === kind ? 'pt-on' : undefined}>
              <input type="radio" name="kind" value={k} checked={k === kind} onChange={() => setKind(k)} />
              {k}
            </label>
          ))}
        </fieldset>
        <p className="pt-fine pt-kindhint">Defect: something isn’t working. Damage: something got hit or broken.</p>

        {crash && (
          <p className="pt-note">
            {forOffice ? (
              <>
                <b>Everyone safe?</b> Make sure 911 was called if anyone is hurt. Then ask the driver for the town, how many were hurt and whether anything was towed.
              </>
            ) : (
              <>
                <b>Everyone safe?</b> Call 911 if anyone is hurt, then call David. Fill this in once you can.
              </>
            )}
          </p>
        )}

        {(crash || roadside) && (
          <fieldset className="pt-sub">
            <legend>{crash ? 'For FX4’s accident record' : 'For FX4’s inspection record'}</legend>
            <div className="pt-two">
              <div>
                <label htmlFor="pt-place">{roadside ? 'Where (town or port of entry)' : 'Town or city'}</label>
                <input id="pt-place" value={place} onChange={(e) => setPlace(e.target.value)} />
              </div>
              <div>
                <label htmlFor="pt-state">State</label>
                <input id="pt-state" value={usState} maxLength={2} autoCapitalize="characters" placeholder="OR" onChange={(e) => setUsState(e.target.value)} />
              </div>
            </div>
            {crash && (
              <>
                <div className="pt-two">
                  <div>
                    <label htmlFor="pt-hurt">People hurt and taken for treatment</label>
                    <input id="pt-hurt" inputMode="numeric" value={hurt} onChange={(e) => setHurt(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="pt-deaths">Deaths</label>
                    <input id="pt-deaths" inputMode="numeric" value={deaths} onChange={(e) => setDeaths(e.target.value)} />
                  </div>
                </div>
                <fieldset className="pt-chips">
                  <legend>Was any vehicle towed away?</legend>
                  {TOWED.map((t) => (
                    <label key={t} className={t === towed ? 'pt-on' : undefined}>
                      <input type="radio" name="towed" value={t} checked={t === towed} onChange={() => setTowed(t)} />
                      {t}
                    </label>
                  ))}
                </fieldset>
                <label className="pt-check">
                  <input type="checkbox" checked={hazmat} onChange={(e) => setHazmat(e.target.checked)} />
                  Hazardous materials spilled (not counting fuel)
                </label>
                <label htmlFor="pt-police">Police report number, if you have it</label>
                <input id="pt-police" value={police} onChange={(e) => setPolice(e.target.value)} />
              </>
            )}
            {roadside && (
              <>
                <fieldset className="pt-chips">
                  <legend>Result</legend>
                  {INSPECTION_RESULTS.map((r) => (
                    <label key={r} className={r === result ? 'pt-on' : undefined}>
                      <input type="radio" name="result" value={r} checked={r === result} onChange={() => setResult(r)} />
                      {r}
                    </label>
                  ))}
                </fieldset>
                <p className="pt-fine">Add a photo of the inspection report below. FX4 has to sign off any repairs within 15 days.</p>
              </>
            )}
          </fieldset>
        )}

        <label htmlFor="pt-text">{crash ? 'What happened?' : roadside ? 'What did they find?' : 'What’s wrong?'}</label>
        <textarea id="pt-text" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={crash ? 'What happened, in order' : roadside ? 'Example: one violation, clearance light out' : 'Example: right rear marker light is out'} />

        <input id="pt-photos" className="sr pt-filein" type="file" accept="image/*" multiple onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 6))} />
        <label htmlFor="pt-photos" className="pt-btn line block pt-addphotos">
          <Icon name="camera" /> {files.length ? `${files.length} ${files.length === 1 ? 'photo' : 'photos'} added · change` : 'Add photos'}
        </label>
        {previews.length > 0 && (
          <div className="pt-thumbs">
            {previews.map((src, i) => (
              <img key={src} src={src} alt={`Photo ${i + 1} of ${previews.length}`} />
            ))}
          </div>
        )}

        <label className="pt-check">
          <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
          Urgent: it isn’t safe to drive
        </label>

        {err && (
          <p className="pt-err" role="alert">
            {err}
          </p>
        )}
        <button className="pt-btn red" type="submit" disabled={busy}>
          {busy ? (files.length ? 'Saving report and photos…' : 'Saving…') : forOffice ? 'Save report' : 'Send report'}
        </button>
        <p className="pt-fine">
          {forOffice ? 'The report shows the time you save it. Photos they texted you can go on it too.' : 'The time is added for you.'}
          {live ? (forOffice ? '' : ' Photos are made smaller on your phone before they go.') : m.practice ? ' Practice: nothing is sent.' : ' Demo: it’s saved in this browser only.'}
        </p>
      </form>
    </Page>
  );
}

/* ---------- Team and business info ---------- */

export function Team() {
  const s = usePortal();
  const m = useMeta();
  const locked = useLocked();
  const people = s.people.filter((p) => p.active !== false && !p.pending);
  const listed = people.filter((p) => isListed(s, p.id));
  const hidden = people.length - listed.length;
  return (
    <Page title="Team" kicker={OFFICE.name}>
      <section className="pt-card" aria-labelledby="pt-office">
        <h2 id="pt-office">Office</h2>
        <a className="pt-btn block" href={OFFICE.tel}>
          <Icon name="phone" /> {OFFICE.phone}
        </a>
        <dl className="pt-sheet tight">
          <div>
            <dt>Address</dt>
            <dd>{OFFICE.address}</dd>
          </div>
          <div>
            <dt>Office</dt>
            <dd>
              {OFFICE.officeHours}
            </dd>
          </div>
          <div>
            <dt>Warehouse</dt>
            <dd>
              {OFFICE.warehouseHours}
            </dd>
          </div>
          <div>
            <dt>USDOT · MC</dt>
            <dd className="mono">
              {OFFICE.usdot} · {OFFICE.mc}
            </dd>
          </div>
        </dl>
      </section>

      <h2 className="pt-h2">People</h2>
      {locked && <NeedSignIn what="the team list" />}
      <ul className="pt-people" hidden={locked}>
        {listed.map((p) => (
          <li key={p.id}>
            <span>
              <b>{p.name}</b> {p.sample && <Sample />}
              <small>{p.title}</small>
            </span>
            {p.tel ? (
              <a className="pt-mini" href={p.tel} aria-label={`Call ${p.name}, ${p.phone}`}>
                <Icon name="phone" size={18} /> {p.phone}
              </a>
            ) : (
              <span className="pt-fine">Through the office</span>
            )}
          </li>
        ))}
      </ul>
      {!locked && (
        <p className="pt-fine">
          Numbers show only for people who agreed to list them. {m.mode === 'live' ? 'Only people signed in to the FX4 portal see this page.' : 'Anyone with the portal link can see this page.'}
          {hidden > 0 ? ` ${hidden === 1 ? '1 person isn’t' : `${hidden} people aren’t`} listed.` : ''}
        </p>
      )}
      <Link className="pt-btn line block" to="/portal/news">
        Announcements
      </Link>
    </Page>
  );
}

/* ---------- Announcements ---------- */

export function News() {
  const s = usePortal();
  const locked = useLocked();
  const ids = s.posts.map((p) => p.id).join(',');
  useEffect(() => {
    actions.seen(ids ? ids.split(',') : []);
  }, [ids]);
  return (
    <Page title="Announcements" back={{ to: '/portal/team', label: 'Team' }}>
      {locked && <NeedSignIn what="announcements" />}
      {!locked && s.posts.length === 0 && <p className="pt-fine">No announcements yet.</p>}
      <ul className="pt-posts">
        {s.posts.map((p) => (
          <li key={p.id} className="pt-card">
            <h2>
              {p.title} {p.sample && <Sample />}
            </h2>
            {p.body && <p>{p.body}</p>}
            <small>
              {nameOf(s, p.by)} · {when(p.at)}
            </small>
          </li>
        ))}
      </ul>
    </Page>
  );
}
