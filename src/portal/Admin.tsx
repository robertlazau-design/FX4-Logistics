// The office side, for Daniel and David, at /portal/office. Live, they sign in with Google and
// only the accounts on the office list get in; the server checks every office action. Here:
// what needs attention, announcements, the team list (with the checklist for when a driver
// leaves and switching a phone off, and OK-ing drivers who asked to join), trucks and trailers
// (checking the ones drivers added), the sign-off record and handbook, the Problems board,
// crashes and inspections, and the questions only Daniel can answer (keep or change each one).
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SITE_URL } from '../seo';
import { UNIT_DEFAULTS } from './data';
import { guideBySlug } from './guides';
import { STARTER_HANDBOOK, starterText, type StarterRule } from './handbook';
import { OTHER_ASKS, askCounts, guideAsks, startAsks, type Ask } from './answers';
import {
  DAY_MS,
  REPORT_STATUSES,
  ROLES,
  UNIT_KINDS,
  actions,
  currentVersion,
  dotAccident,
  exportUrl,
  isListed,
  keepUntil,
  lastSignoff,
  nameOf,
  photoUrl,
  toSign,
  unitOf,
  useMeta,
  usePortal,
  when,
  whenDay,
  type LeavingStep,
  type Person,
  type ReportStatus,
  type Role,
  type State,
  type Unit,
  type UnitKind,
  type AnswerMode,
} from './store';
import { Icon, Page, Sample, Std, Tbd } from './ui';
import { TourButton, tourTaken } from './Tour';

const driversOf = (s: State) => s.people.filter((p) => p.role === 'driver' && p.active !== false && !p.pending);
const waitingOf = (s: State) => s.people.filter((p) => p.pending && p.active !== false);
const useDemo = () => useMeta().mode !== 'live';

/* ---------- Office sign-in (live) ---------- */

type GoogleId = {
  accounts: { id: { initialize(o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }): void; renderButton(el: HTMLElement, o: Record<string, unknown>): void } };
};
let gis: Promise<GoogleId> | null = null;
const loadGis = () =>
  (gis ??= new Promise<GoogleId>((ok, no) => {
    const el = document.createElement('script');
    el.src = 'https://accounts.google.com/gsi/client';
    el.async = true;
    el.onload = () => ok((window as unknown as { google: GoogleId }).google);
    el.onerror = () => {
      gis = null;
      no(new Error('Google sign-in didn’t load'));
    };
    document.head.appendChild(el);
  }));

// Every office screen sits behind this. In the demo it lets everyone through.
export function OfficeGate({ children }: { children: ReactNode }) {
  const m = useMeta();
  if (m.mode !== 'live' || m.session.kind === 'office') return <>{children}</>;
  return <OfficeSignIn />;
}

function OfficeSignIn() {
  const m = useMeta();
  const box = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState('');
  const client = m.ready.google;
  useEffect(() => {
    if (!client || !box.current) return;
    let gone = false;
    loadGis()
      .then((g) => {
        if (gone || !box.current) return;
        g.accounts.id.initialize({
          client_id: client,
          callback: async ({ credential }) => {
            const r = await actions.officeSignIn(credential);
            if (!r.ok) setErr(r.error);
          },
        });
        g.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', width: 280 });
      })
      .catch(() => setErr('Google sign-in didn’t load. Check the signal and try again.'));
    return () => {
      gone = true;
    };
  }, [client]);
  return (
    <Page title="Office sign-in" back={{ to: '/portal', label: 'Portal home' }}>
      <p className="pt-lede">The office side is for Daniel and David. Sign in with your FX4 Google account.</p>
      {client ? <div className="pt-google" ref={box} /> : <p className="pt-err">Office sign-in isn’t switched on yet.</p>}
      {err && (
        <p className="pt-err" role="alert">
          {err}
        </p>
      )}
      <p className="pt-fine">Only the accounts on the office list get in. Drivers use the driver side on their own phones.</p>
      <TourButton who="office" label="Try a practice run first" sub="See the office side with made-up drivers and trucks. No sign-in needed." />
    </Page>
  );
}

function unitStatus(s: State, u: Unit) {
  const live = s.reports.filter((r) => r.unit === u.id && r.status !== 'Fixed');
  if (live.some((r) => r.status === 'In the shop')) return 'In the shop';
  if (live.length) return 'Needs a look';
  return 'OK';
}
const cls = (status: string) => `pt-status s-${status.replace(/\s/g, '').toLowerCase()}`;

// The link drivers need, and a ready message to send it with. Opening the text app sends nothing:
// Daniel or David picks the people and taps send themselves.
const PORTAL_LINK = `${SITE_URL.replace(/\/$/, '')}/portal`;
const INVITE = `Here’s the FX4 team portal: ${PORTAL_LINK} Open it and type your cell number. You’ll get a text code. No password. New to it? Add your name, and we’ll OK you.`;

function ShareLink() {
  const [copied, setCopied] = useState<'yes' | 'no' | ''>('');
  return (
    <div className="pt-share">
      <p className="mono pt-share-link">{PORTAL_LINK.replace(/^https?:\/\//, '')}</p>
      <div className="pt-row2">
        <button
          className="pt-btn line"
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(INVITE);
              setCopied('yes');
            } catch {
              setCopied('no');
            }
          }}
        >
          {copied === 'yes' ? 'Copied' : 'Copy the message'}
        </button>
        <a className="pt-btn line" href={`sms:?&body=${encodeURIComponent(INVITE)}`}>
          Text it
        </a>
      </div>
      {copied === 'no' && <p className="pt-fine">Couldn’t copy here. Press and hold the link above to copy it.</p>}
    </div>
  );
}

// Day one on the office side: what to do first, in order. Each line ticks itself off from what's in
// the portal (the tour line from this browser). It folds away when it's all done or Daniel hides it.
const SETUP_HIDDEN = 'fx4-portal-setup-hidden-v1';
function Setup() {
  const s = usePortal();
  const m = useMeta();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(SETUP_HIDDEN) === '1';
    } catch {
      return false;
    }
  });
  const drivers = s.people.filter((p) => p.role === 'driver' && !p.sample);
  const okd = drivers.filter((p) => !p.pending && p.active !== false);
  const joins = waitingOf(s).length;
  const steps = [
    {
      id: 'tour',
      done: tourTaken('office'),
      title: 'Take the 3-minute tour',
      text: 'A practice copy with made-up drivers. Nothing you tap is real.',
      action: <TourButton who="office" label="Start the tour" className="pt-btn line" plain />,
    },
    {
      id: 'crash',
      done: !!s.answers?.['guide.accident'],
      title: 'Answer the crash question',
      text: 'What drivers should say at a crash scene. Until you answer, they see “ask David”.',
      action: (
        <Link className="pt-btn line" to="/portal/office/questions">
          Answer it
        </Link>
      ),
    },
    {
      id: 'link',
      done: drivers.length > 0,
      title: 'Send drivers the link',
      text: 'They sign in with their cell number. Anyone you haven’t added shows up on your Team list.',
      action: <ShareLink />,
    },
    {
      id: 'ok',
      done: okd.length > 0 && joins === 0,
      title: 'OK drivers as they ask to join',
      text: joins ? `${joins === 1 ? '1 driver is' : `${joins} drivers are`} waiting now.` : 'Each one checked their number with a text code first.',
      action: (
        <Link className={joins ? 'pt-btn red' : 'pt-btn line'} to="/portal/office/team">
          Team list
        </Link>
      ),
    },
    {
      id: 'rules',
      done: s.rules.length > 0,
      title: 'Start the rules',
      text: 'Begin from the standard handbook once FX4’s lawyer has read it.',
      action: (
        <Link className="pt-btn line" to="/portal/office/sign-offs">
          Rules and sign-offs
        </Link>
      ),
    },
    {
      id: 'units',
      done: s.units.some((u) => !u.sample),
      title: 'Add trucks and print stickers (optional)',
      text: 'Drivers can also add them as they go.',
      action: (
        <Link className="pt-btn line" to="/portal/office/units">
          Trucks and trailers
        </Link>
      ),
    },
  ];
  const done = steps.filter((x) => x.done).length;
  if (m.practice || hidden || done === steps.length) return null;
  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(SETUP_HIDDEN, '1');
    } catch {
      /* private browsing: it comes back next time */
    }
  };
  const next = steps.find((x) => !x.done)?.id;
  return (
    <section className="pt-card pt-setup" aria-labelledby="pt-setup-h">
      <div className="pt-setup-hd">
        <h2 id="pt-setup-h">Getting set up</h2>
        <span className="mono">
          {done} of {steps.length} done
        </span>
      </div>
      <ol className="pt-setup-list">
        {steps.map((x, i) => (
          <li key={x.id} className={x.done ? 'pt-setup-done' : x.id === next ? 'pt-setup-next' : undefined}>
            <span className="pt-start-n" aria-hidden="true">
              {x.done ? <Icon name="check" size={18} /> : i + 1}
            </span>
            <div>
              <b>
                {x.title}
                {x.done && <span className="sr"> (done)</span>}
              </b>
              {!x.done && (
                <>
                  <p className="pt-fine">{x.text}</p>
                  {x.action}
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      <button className="pt-linkbtn" type="button" onClick={hide}>
        Hide this list
      </button>
    </section>
  );
}

export function AdminHome() {
  const s = usePortal();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [posted, setPosted] = useState(false);
  const open = s.reports.filter((r) => r.status !== 'Fixed');
  const urgentOpen = open.filter((r) => r.urgent && r.status === 'Open');
  const crashes = open.filter((r) => r.crash && !r.urgent);
  const m = useMeta();
  const shop = s.units.filter((u) => unitStatus(s, u) === 'In the shop').length;
  const waiting = driversOf(s).filter((d) => toSign(s, d.id).length > 0);
  const notHelpful = Object.entries(
    s.feedback.filter((f) => !f.helped).reduce<Record<string, number>>((a, f) => ({ ...a, [f.guide]: (a[f.guide] ?? 0) + 1 }), {}),
  );
  const post = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    void actions.post('office', title.trim(), body.trim());
    setTitle('');
    setBody('');
    setPosted(true);
  };
  const joins = waitingOf(s);
  const newUnits = s.units.filter((u) => u.checked === false && u.active !== false);
  const asks = askCounts(s.answers);
  // The most pressing first: urgent reports and crashes, then people and units waiting on the office.
  const flagged = [...urgentOpen, ...crashes].sort((a, b) => b.at - a.at);
  const shown = flagged.slice(0, 3);
  const anyStats = open.length + shop + waiting.length + s.posts.length > 0;
  return (
    <Page title="Office" kicker={m.session.kind === 'office' ? `Signed in as ${m.session.email}` : 'Daniel and David'} wide>
      {m.mode === 'live' && !m.ready.mail && (
        <p className="pt-err" role="note">
          Email alerts for urgent reports, crashes and join requests aren’t switched on yet. Check this page for new ones.
        </p>
      )}
      {(flagged.length > 0 || joins.length > 0 || newUnits.length > 0) && (
        <div className="pt-alerts">
          {shown.map((r) => (
            <Link key={r.id} className="pt-alert red" to={r.crash ? '/portal/office/records' : '/portal/office/maintenance'}>
              <Icon name={r.crash ? 'alert' : 'wrench'} />
              <span>
                <b>
                  {r.urgent ? 'Urgent: ' : ''}
                  {unitOf(s, r.unit)?.label ?? r.unit} · {r.kind}
                </b>
                <small>
                  {nameOf(s, r.by)} · {when(r.at)} · {r.text.length > 60 ? `${r.text.slice(0, 60)}…` : r.text}
                </small>
              </span>
              <Icon name="chevron" size={20} />
            </Link>
          ))}
          {flagged.length > shown.length && (
            <Link className="pt-alert red" to="/portal/office/maintenance">
              <Icon name="alert" />
              <span>
                <b>{flagged.length - shown.length} more urgent or crash reports</b>
                <small>On the Problems list</small>
              </span>
              <Icon name="chevron" size={20} />
            </Link>
          )}
          {joins.length > 0 && (
            <Link className="pt-alert red" to="/portal/office/team">
              <Icon name="users" />
              <span>
                <b>{joins.length === 1 ? '1 person asking to join' : `${joins.length} people asking to join`}</b>
                <small>{joins.map((p) => p.name).join(', ')} · tap to OK them</small>
              </span>
              <Icon name="chevron" size={20} />
            </Link>
          )}
          {newUnits.length > 0 && (
            <Link className="pt-alert" to="/portal/office/units">
              <Icon name="truck" />
              <span>
                <b>{newUnits.length === 1 ? '1 new unit to check' : `${newUnits.length} new units to check`}</b>
                <small>Added by drivers: {newUnits.map((u) => u.label).join(', ')}</small>
              </span>
              <Icon name="chevron" size={20} />
            </Link>
          )}
        </div>
      )}
      <Setup />
      {anyStats && (
        <div className="pt-stats">
          <Link to="/portal/office/maintenance" className={urgentOpen.length ? 'pt-stat red' : 'pt-stat'}>
            <b>{open.length}</b>
            <span>Open problems{urgentOpen.length ? ` · ${urgentOpen.length} urgent` : ''}</span>
          </Link>
          <Link to="/portal/office/maintenance" className="pt-stat">
            <b>{shop}</b>
            <span>{shop === 1 ? 'Unit in the shop' : 'Units in the shop'}</span>
          </Link>
          <Link to="/portal/office/sign-offs" className={waiting.length ? 'pt-stat red' : 'pt-stat'}>
            <b>{waiting.length}</b>
            <span>{waiting.length === 1 ? 'Driver hasn’t signed' : 'Drivers haven’t signed'}</span>
          </Link>
          <a href="#pt-post" className="pt-stat">
            <b>{s.posts.length}</b>
            <span>{s.posts.length === 1 ? 'Announcement' : 'Announcements'}</span>
          </a>
        </div>
      )}

      <div className="pt-adminlinks">
        <Link className="pt-tile" to="/portal/office/maintenance">
          <Icon name="wrench" size={28} />
          <b>Problems{open.length ? ` · ${open.length} open` : ''}</b>
          <small>Every problem report, with photos, time and who sent it</small>
        </Link>
        <Link className="pt-tile" to="/portal/office/team">
          <Icon name="users" size={28} />
          <b>Team list</b>
          <small>OK new drivers, whose numbers show, and the checklist for when one leaves</small>
        </Link>
        <Link className="pt-tile" to="/portal/office/units">
          <Icon name="truck" size={28} />
          <b>Trucks and trailers</b>
          <small>Check the ones drivers add, the lock (never the code), guides and specs</small>
        </Link>
        <Link className="pt-tile" to="/portal/office/sign-offs">
          <Icon name="shield" size={28} />
          <b>Rules and sign-offs</b>
          <small>{s.rules.length ? 'Change a rule, and who signed which version, and when' : 'Start from the standard handbook, then see who signed'}</small>
        </Link>
        <Link className="pt-tile" to="/portal/office/questions">
          <Icon name="question" size={28} />
          <b>
            Questions for Daniel · {asks.confirm} to confirm{asks.open ? ` · ${asks.open} open` : ''}
          </b>
          <small>Keep or change each standard answer, a few at a time</small>
        </Link>
        <Link className="pt-tile" to="/portal/office/records">
          <Icon name="clipboard" size={28} />
          <b>Crashes and inspections{dueSignoffs(s) ? ` · ${dueSignoffs(s)} to sign off` : ''}</b>
          <small>The accident register and the 15-day sign-off for roadside inspections</small>
        </Link>
        <Link className="pt-tile" to="/portal/office/stickers">
          <Icon name="qr" size={28} />
          <b>QR stickers</b>
          <small>Print one for every trailer and truck</small>
        </Link>
      </div>

      <div className="pt-grid2">
        <form className="pt-card pt-form" id="pt-post" onSubmit={post}>
          <h2>Post an announcement</h2>
          <label htmlFor="pt-nt">Headline</label>
          <input id="pt-nt" value={title} onChange={(e) => { setTitle(e.target.value); setPosted(false); }} />
          <label htmlFor="pt-nb">Details</label>
          <textarea id="pt-nb" rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
          <button className="pt-btn red" type="submit">
            Post to the team
          </button>
          <p className="pt-fine" aria-live="polite">{posted ? 'Posted. It shows as new on every home screen.' : 'Shows as new on every home screen.'}</p>
          {s.posts.length > 0 && (
            <>
              <h3 className="pt-recent-h">Posted</h3>
              <ul className="pt-plain pt-recent">
                {s.posts.slice(0, 3).map((p) => (
                  <li key={p.id}>
                    <b>{p.title}</b> <small>{whenDay(p.at)}</small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </form>
        {notHelpful.length > 0 && (
          <section className="pt-card">
            <h2>Guides drivers said didn’t help</h2>
            <ul className="pt-plain">
              {notHelpful.map(([slug, n]) => (
                <li key={slug}>
                  <Link to={`/portal/guides/${slug}`}>{guideBySlug(slug)?.title}</Link> · {n} {n === 1 ? 'time' : 'times'}
                </li>
              ))}
            </ul>
            <p className="pt-fine">These are the questions still reaching your phone. Fix the guide and the calls drop.</p>
          </section>
        )}
      </div>
    </Page>
  );
}

/* ---------- Crashes and roadside inspections ---------- */

// Live: download a record as a spreadsheet file, for an auditor or the insurer.
function Exports() {
  if (useDemo()) return null;
  return (
    <div className="pt-row2 pt-exports">
      <a className="pt-btn line" href={exportUrl('accidents')} download>
        <Icon name="file" /> Accident register (CSV)
      </a>
      <a className="pt-btn line" href={exportUrl('inspections')} download>
        <Icon name="file" /> Roadside inspections (CSV)
      </a>
    </div>
  );
}

const dueSignoffs = (s: State) => s.reports.filter((r) => r.roadside && r.roadside.result !== 'No violations' && !r.roadside.certified).length;

export function Records() {
  const s = usePortal();
  const crashes = s.reports.filter((r) => r.crash);
  const inspections = s.reports.filter((r) => r.roadside);
  const now = Date.now();
  return (
    <Page title="Crashes and inspections" back={{ to: '/portal/office', label: 'Office' }} kicker="Records FX4 must keep" wide>
      <p className="pt-lede">Filled in from drivers’ crash and roadside inspection reports. Nothing here can be deleted.</p>
      <Exports />

      <h2 className="pt-h2">Accident register</h2>
      <p className="pt-fine">
        Only DOT accidents go on the register: a death, someone treated away from the scene, or a vehicle towed away (49 CFR 390.5). Keep it 3 years, with copies of the police and insurer
        reports (49 CFR 390.15).
      </p>
      {crashes.length === 0 ? (
        <p>No crashes reported.</p>
      ) : (
        <div className="pt-tablewrap" tabIndex={0} role="region" aria-label="Accident register">
          <table className="pt-table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Where</th>
                <th scope="col">Driver</th>
                <th scope="col">Treated away from scene</th>
                <th scope="col">Deaths</th>
                <th scope="col">Towed</th>
                <th scope="col">Hazmat spilled</th>
                <th scope="col">DOT accident?</th>
                <th scope="col">Police report</th>
                <th scope="col">Copies filed</th>
                <th scope="col">Keep until</th>
              </tr>
            </thead>
            <tbody>
              {crashes.map((r) => {
                const c = r.crash!;
                const dot = dotAccident(c);
                return (
                  <tr key={r.id}>
                    <td>
                      {whenDay(r.at)}
                      {r.sample && <small>Sample</small>}
                    </td>
                    <td>
                      {c.place}, {c.state}
                      <small>{unitOf(s, r.unit)?.label}</small>
                    </td>
                    <td>
                      {nameOf(s, r.by)}
                      {r.phoned ? ' (phoned in)' : ''}
                    </td>
                    <td>{c.hurt}</td>
                    <td>{c.deaths}</td>
                    <td>{c.towed}</td>
                    <td>{c.hazmat ? 'Yes' : 'No'}</td>
                    <td className={dot === 'Yes' ? 'pt-need' : undefined}>{dot === 'Check' ? 'Check the tow' : dot}</td>
                    <td>{c.police || <span className="pt-fine">Not given</span>}</td>
                    <td>
                      <label className="pt-check pt-check-sm">
                        <input type="checkbox" checked={!!c.copies} onChange={() => void actions.copiesFiled(r.id)} />
                        <span>{c.copies ? `Filed ${whenDay(c.copies)}` : 'Not yet'}</span>
                      </label>
                    </td>
                    <td>{whenDay(keepUntil(r).at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="pt-h2">Roadside inspections</h2>
      <p className="pt-fine">
        Sign off the repairs within 15 days of the inspection, send the form back if the state asks, and keep a copy for 12 months (49 CFR 396.9(d)).
      </p>
      {inspections.length === 0 ? (
        <p>No roadside inspections reported.</p>
      ) : (
        <div className="pt-tablewrap" tabIndex={0} role="region" aria-label="Roadside inspections">
          <table className="pt-table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Unit and place</th>
                <th scope="col">Driver</th>
                <th scope="col">Result</th>
                <th scope="col">Sign off by</th>
                <th scope="col">Repairs signed off</th>
                <th scope="col">Keep until</th>
              </tr>
            </thead>
            <tbody>
              {inspections.map((r) => {
                const x = r.roadside!;
                const due = r.at + 15 * DAY_MS;
                const clean = x.result === 'No violations';
                const late = !clean && !x.certified && now > due;
                return (
                  <tr key={r.id}>
                    <td>
                      {whenDay(r.at)}
                      {r.sample && <small>Sample</small>}
                    </td>
                    <td>
                      {unitOf(s, r.unit)?.label}
                      <small>
                        {x.place}, {x.state}
                      </small>
                    </td>
                    <td>
                      {nameOf(s, r.by)}
                      {r.phoned ? ' (phoned in)' : ''}
                    </td>
                    <td>{x.result}</td>
                    <td className={late ? 'pt-need' : undefined}>{clean ? 'Nothing to fix' : `${whenDay(due)}${late ? ', late' : ''}`}</td>
                    <td>
                      {clean ? (
                        <span className="pt-fine">Not needed</span>
                      ) : (
                        <label className="pt-check pt-check-sm">
                          <input type="checkbox" checked={!!x.certified} onChange={() => void actions.certify(r.id)} />
                          <span>{x.certified ? `Signed ${whenDay(x.certified)}` : 'Not yet'}</span>
                        </label>
                      )}
                    </td>
                    <td>{whenDay(keepUntil(r).at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}

/* ---------- Questions for Daniel ---------- */

// Every spot only FX4 can answer (collected in answers.tsx from the guides, the first-week page
// and the office's own list). Daniel keeps the standard answer, writes FX4's own, or goes back
// to the standard one; drivers see FX4's answer as soon as it's saved.
function AskItem({ ask, onSaved }: { ask: Ask; onSaved?: () => void }) {
  const s = usePortal();
  const a = s.answers?.[ask.key];
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const id = `ask-${ask.key.replace(/[^a-z0-9]/g, '-')}`;
  const edit = () => {
    setText(a?.mode === 'change' ? a.text : (ask.std ?? ''));
    setErr('');
    setEditing(true);
  };
  const save = async (mode: AnswerMode, t = '') => {
    if (mode === 'change' && t.trim().length < 2) return setErr('Write FX4’s answer.');
    setBusy(true);
    const r = await actions.answer(ask.key, mode, t.trim());
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setErr('');
    setEditing(false);
    if (mode !== 'reset') onSaved?.();
  };
  return (
    <li className="pt-ask">
      <p className="pt-ask-q">
        {ask.q} {ask.hold && !a && <span className="pt-tbd">Drivers see “ask David” until you answer</span>}
      </p>
      {ask.where ? (
        <Link className="pt-ask-where" to={ask.where.to}>
          {ask.where.label}
        </Link>
      ) : editing ? (
        <form
          className="pt-form pt-ask-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save('change', text);
          }}
          noValidate
        >
          <label htmlFor={id}>FX4’s answer, as drivers will read it</label>
          <textarea id={id} rows={3} value={text} onChange={(e) => setText(e.target.value)} />
          <p className="pt-fine">Never a lock, gate or fuel card code: those stay by phone.</p>
          <div className="pt-row2">
            <button className="pt-btn red" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </button>
            <button className="pt-btn line" type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : a ? (
        <>
          <p className="pt-std-a">
            <span className="pt-fx4tag">FX4</span> {a.mode === 'change' ? a.text : ask.std}
          </p>
          <p className="pt-ask-btns">
            <small>
              {a.mode === 'keep' ? 'Standard answer kept' : 'FX4’s own answer'} · {when(a.at)}
            </small>
            <button className="pt-mini" type="button" onClick={edit}>
              Change
            </button>
            {ask.std && (
              <button className="pt-mini" type="button" disabled={busy} onClick={() => void save('reset')}>
                Back to standard
              </button>
            )}
          </p>
        </>
      ) : (
        <>
          {ask.std ? (
            <p className="pt-std-a">
              <Std /> {ask.std}
            </p>
          ) : (
            <p className="pt-std-a">
              <Tbd>Open</Tbd> No standard answer: only FX4 can answer this.
            </p>
          )}
          <p className="pt-ask-btns">
            {ask.std && (
              <button className="pt-mini pt-keep" type="button" disabled={busy} onClick={() => void save('keep')}>
                <Icon name="check" size={16} /> Keep it
              </button>
            )}
            <button className="pt-mini" type="button" onClick={edit}>
              {ask.std ? 'Change it' : 'Answer it'}
            </button>
          </p>
        </>
      )}
      {err && (
        <p className="pt-err" role="alert">
          {err}
        </p>
      )}
    </li>
  );
}

function AskList({ items }: { items: Ask[] }) {
  return (
    <ul className="pt-plain pt-asks">
      {items.map((it) => (
        <AskItem key={it.key} ask={it} />
      ))}
    </ul>
  );
}

type QItem = { ask: Ask; where: string; to?: string };

// Every question the office can answer here (not the "do it on that page" ones), the ones drivers
// act on after a crash first, then in the order a new driver meets them.
function questionItems(): QItem[] {
  const items: QItem[] = [
    ...startAsks().map((ask) => ({ ask, where: 'New here? Start here', to: '/portal/start' })),
    ...guideAsks().flatMap(({ guide, items }) => items.map((ask) => ({ ask, where: `the ${guide.title} guide`, to: `/portal/guides/${guide.slug}` }))),
    ...OTHER_ASKS.flatMap((g) => g.items.map((ask) => ({ ask, where: g.group }))),
  ].filter((x) => !x.ask.where);
  return [...items.filter((x) => x.ask.hold), ...items.filter((x) => !x.ask.hold)];
}

// One question at a time: Keep it or Change it saves and the next one comes up; Skip for now
// passes it by for this visit.
function OneAtATime({ todo, total, onAll }: { todo: QItem[]; total: number; onAll: () => void }) {
  const [skipped, setSkipped] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const head = useRef<HTMLHeadingElement>(null);
  const shown = useRef<string | undefined>(undefined);
  const left = todo.filter((x) => !skipped.includes(x.ask.key));
  const cur = left[0];
  const done = total - todo.length;
  // When the question changes (saved or skipped), its buttons are gone: put the keyboard on the next one.
  useEffect(() => {
    if (shown.current !== undefined && shown.current !== (cur?.ask.key ?? '')) head.current?.focus();
    shown.current = cur?.ask.key ?? '';
  }, [cur?.ask.key]);
  const next = (saved: boolean) => setNote(saved ? 'Saved. Drivers see it now.' : '');
  return (
    <section className="pt-card pt-one" aria-labelledby="pt-one-h">
      <div className="pt-setup-hd">
        <h2 id="pt-one-h" ref={head} tabIndex={-1}>
          {cur ? (cur.ask.hold ? 'Answer this one first' : 'Next question') : skipped.length ? `${skipped.length} skipped for now` : 'All answered'}
        </h2>
        <span className="mono">
          {done} of {total} done
        </span>
      </div>
      <div className="pt-qprog" aria-hidden="true">
        <span style={{ width: `${Math.round((done / Math.max(total, 1)) * 100)}%` }} />
      </div>
      <p className="pt-saved" role="status">
        {note}
      </p>
      {cur ? (
        <>
          <p className="pt-fine pt-one-where">
            {cur.to ? (
              <>
                Drivers see it on <Link to={cur.to}>{cur.where}</Link>.
              </>
            ) : (
              <>About {cur.where.toLowerCase()}.</>
            )}
          </p>
          <ul className="pt-plain pt-asks">
            <AskItem key={cur.ask.key} ask={cur.ask} onSaved={() => next(true)} />
          </ul>
          <button
            className="pt-linkbtn"
            type="button"
            onClick={() => {
              setSkipped([...skipped, cur.ask.key]);
              next(false);
            }}
          >
            Skip for now
          </button>
        </>
      ) : skipped.length ? (
        <>
          <p>They’ll wait. Nothing here holds up the portal.</p>
          <button
            className="pt-btn red"
            type="button"
            onClick={() => {
              setSkipped([]);
              next(false);
            }}
          >
            Go back to them
          </button>
        </>
      ) : (
        <p>Drivers see FX4’s answers now. You can change any of them any time.</p>
      )}
      <button className="pt-linkbtn pt-one-all" type="button" onClick={onAll}>
        See all {total} questions at once
      </button>
    </section>
  );
}

export function Questions() {
  const s = usePortal();
  const c = askCounts(s.answers);
  const items = questionItems();
  const todo = items.filter((x) => !s.answers?.[x.ask.key]);
  const [all, setAll] = useState(() => todo.length === 0);
  const first = items.filter((x) => x.ask.hold && !s.answers?.[x.ask.key]).map((x) => x.ask);
  return (
    <Page title="Questions for Daniel" back={{ to: '/portal/office', label: 'Office' }} kicker={`${c.confirm} to confirm · ${c.open} open · ${c.answered} answered`} wide>
      <p className="pt-lede">
        Spots in the portal only FX4 can answer. Most already show the usual answer: keep it, or change it to FX4’s own words. Drivers see your answer right away. Do a few at a time.
      </p>
      {!all ? (
        <OneAtATime todo={todo} total={items.length} onAll={() => setAll(true)} />
      ) : (
        <>
          {todo.length > 0 && (
            <div className="pt-row2 pt-exports">
              <button className="pt-btn red" type="button" onClick={() => setAll(false)}>
                One at a time · {todo.length} left
              </button>
            </div>
          )}
          {first.length > 0 && (
            <section className="pt-card pt-first">
              <h2>Answer these first</h2>
              <p className="pt-fine">Drivers need this after a crash, so until you answer, they see “ask David”.</p>
              <AskList items={first} />
            </section>
          )}
          <div className="pt-grid2">
            <section className="pt-card">
              <h2>A new driver’s first week</h2>
              <AskList items={startAsks()} />
              <p className="pt-fine">
                Shows on <Link to="/portal/start">New here? Start here</Link>.
              </p>
            </section>
            {OTHER_ASKS.map((q) => (
              <section className="pt-card" key={q.group}>
                <h2>{q.group}</h2>
                <AskList items={q.items} />
              </section>
            ))}
          </div>
          <h2 className="pt-h2">Guides</h2>
          <div className="pt-grid2">
            {guideAsks().map(({ guide, items }) => (
              <section className="pt-card" key={guide.slug}>
                <h3>
                  <Link to={`/portal/guides/${guide.slug}`}>{guide.title}</Link>
                </h3>
                <AskList items={items} />
              </section>
            ))}
          </div>
        </>
      )}
    </Page>
  );
}

/* ---------- Team list ---------- */

const LEAVING: { step: LeavingStep; label: string }[] = [
  { step: 'codes', label: 'Lock codes changed' },
  { step: 'keys', label: 'Keys back' },
  { step: 'fuel', label: 'Fuel card back' },
  { step: 'files', label: 'Driver file updated' },
  { step: 'phone', label: 'Phone sign-in switched off' },
];
const ROLE_LABEL: Record<Role, string> = { driver: 'Driver', dispatch: 'Dispatch', owner: 'Owner' };
const blankPerson = { name: '', role: 'driver' as Role, title: 'Class A driver', phone: '', listed: false, active: true };

function PersonForm({ person, onDone }: { person?: Person; onDone: () => void }) {
  const [f, setF] = useState(() => (person ? { name: person.name, role: person.role, title: person.title, phone: person.phone ?? '', listed: person.listed, active: person.active !== false } : blankPerson));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const key = person?.id ?? 'new';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) return setErr('Add their name.');
    if (f.phone.trim() && f.phone.replace(/\D/g, '').replace(/^1/, '').length !== 10) return setErr('Use a 10-digit US cell number, like (503) 555-0101.');
    setBusy(true);
    const r = await actions.savePerson({ id: person?.id, ...f, name: f.name.trim(), title: f.title.trim() });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    onDone();
  };
  return (
    <form className="pt-form pt-personform" onSubmit={submit} noValidate>
      <div className="pt-two">
        <div>
          <label htmlFor={`pf-name-${key}`}>Name</label>
          <input id={`pf-name-${key}`} value={f.name} autoComplete="off" onChange={(e) => setF({ ...f, name: e.target.value })} />
        </div>
        <div>
          <label htmlFor={`pf-role-${key}`}>Role</label>
          <select id={`pf-role-${key}`} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="pt-two">
        <div>
          <label htmlFor={`pf-title-${key}`}>Job title</label>
          <input id={`pf-title-${key}`} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        </div>
        <div>
          <label htmlFor={`pf-phone-${key}`}>Cell number (sign-in codes go here)</label>
          <input id={`pf-phone-${key}`} inputMode="tel" autoComplete="off" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="(503) 555-0101" />
        </div>
      </div>
      <label className="pt-check">
        <input type="checkbox" checked={f.listed} disabled={!f.phone.trim()} onChange={(e) => setF({ ...f, listed: e.target.checked })} />
        Show this number on the Team page (they agreed)
      </label>
      {person && (
        <label className="pt-check">
          <input type="checkbox" checked={!f.active} onChange={(e) => setF({ ...f, active: !e.target.checked })} />
          Left FX4: take them off the sign-in list and sign out their phones (their records stay)
        </label>
      )}
      {person?.phone && f.phone !== person.phone && <p className="pt-fine">A new number switches off the phones signed in under the old one.</p>}
      {err && (
        <p className="pt-err" role="alert">
          {err}
        </p>
      )}
      <div className="pt-row2">
        <button className="pt-btn red" type="submit" disabled={busy}>
          {busy ? 'Saving…' : person ? 'Save' : 'Add to the team'}
        </button>
        <button className="pt-btn line" type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function People() {
  const s = usePortal();
  const demo = useDemo();
  const [editing, setEditing] = useState<string | null>(null);
  const [leavers, setLeavers] = useState<string[]>([]);
  const phones = (pid: string) => (s.devices ?? []).filter((d) => d.person === pid);
  return (
    <Page title="Team list" back={{ to: '/portal/office', label: 'Office' }} wide>
      <p className="pt-lede">Drivers sign in on their own phones with a texted code. When someone asks to join, OK them here.</p>
      {s.people.filter((p) => p.role === 'driver' && !p.sample).length === 0 && (
        <section className="pt-card" aria-labelledby="pt-nodrivers">
          <h2 id="pt-nodrivers">No drivers yet</h2>
          <p className="pt-fine">Text your drivers this link. They sign in with their cell number and show up here for your OK.</p>
          <ShareLink />
        </section>
      )}
      {waitingOf(s).length > 0 && (
        <section className="pt-card pt-waiting" aria-labelledby="pt-wait-h">
          <h2 id="pt-wait-h">Asking to join · {waitingOf(s).length}</h2>
          <p className="pt-fine">Each one checked their cell number with a texted code. OK the ones who drive for FX4.</p>
          <ul className="pt-plain">
            {waitingOf(s).map((p) => (
              <li key={p.id} className="pt-wait">
                <span>
                  <b>{p.name}</b>
                  <small>
                    {p.phone}
                    {p.askedAt ? ` · asked ${when(p.askedAt)}` : ''} · {p.listed ? 'OK to show their number' : 'number stays private'}
                  </small>
                </span>
                <span className="pt-wait-btns">
                  <button className="pt-btn red" type="button" onClick={() => void actions.joinOk(p.id)}>
                    <Icon name="check" size={18} /> OK, they’re FX4
                  </button>
                  <button className="pt-btn line" type="button" onClick={() => void actions.joinNo(p.id)}>
                    Not with FX4
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {editing === 'new' ? (
        <section className="pt-card">
          <h2>Add someone</h2>
          <PersonForm onDone={() => setEditing(null)} />
        </section>
      ) : (
        <button className="pt-btn red" type="button" onClick={() => setEditing('new')}>
          <Icon name="users" /> Add someone
        </button>
      )}
      <ul className="pt-peoplecards">
        {s.people.filter((p) => !p.pending).map((p) => {
          const done = LEAVING.filter((l) => s.leaving[p.id]?.[l.step]).length;
          const listed = isListed(s, p.id);
          const on = phones(p.id);
          const gone = p.active === false;
          return (
            <li key={p.id} className={gone ? 'pt-card pt-gone' : 'pt-card'}>
              <div className="pt-person-hd">
                <span>
                  <b>{p.name}</b> {p.sample && <Sample />} {gone && <span className="pt-tbd">{p.declined ? 'Not with FX4' : 'Left FX4'}</span>}
                  <small>
                    {p.title || ROLE_LABEL[p.role]}
                    {p.phone ? ` · ${p.phone}` : ' · no cell number yet'}
                  </small>
                </span>
                {editing !== p.id && (
                  <button className="pt-mini" type="button" onClick={() => setEditing(p.id)}>
                    Edit
                  </button>
                )}
              </div>
              {editing === p.id ? (
                <PersonForm person={p} onDone={() => setEditing(null)} />
              ) : (
                <>
                  {p.phone && !gone && (
                    <label className="pt-check">
                      <input type="checkbox" checked={listed} onChange={(e) => void actions.setListed(p.id, e.target.checked)} />
                      Show this number on the Team page (they agreed)
                    </label>
                  )}
                  {!demo && p.role !== 'owner' && (
                    <p className="pt-phones">
                      <span>{on.length === 0 ? 'Not signed in on any phone' : on.length === 1 ? `Signed in on 1 phone since ${whenDay(on[0].at)}` : `Signed in on ${on.length} phones`}</span>
                      {on.length > 0 && (
                        <button className="pt-mini" type="button" onClick={() => void actions.phoneOff(p.id)}>
                          <Icon name="power" size={16} /> Sign out their phone
                        </button>
                      )}
                    </p>
                  )}
                </>
              )}

              {p.role === 'driver' && editing !== p.id && !p.declined && !gone && done === 0 && !leavers.includes(p.id) && (
                <button className="pt-linkbtn" type="button" onClick={() => setLeavers([...leavers, p.id])}>
                  They left FX4: open the checklist
                </button>
              )}
              {p.role === 'driver' && editing !== p.id && !p.declined && (gone || done > 0 || leavers.includes(p.id)) && (
                <details className="pt-leaving" open={!gone && done < LEAVING.length}>
                  <summary>
                    When a driver leaves · {done} of {LEAVING.length} done
                  </summary>
                  <ul>
                    {LEAVING.map((l) => {
                      const at = s.leaving[p.id]?.[l.step];
                      return (
                        <li key={l.step}>
                          <label className="pt-check">
                            <input type="checkbox" checked={!!at} onChange={() => void actions.tick(p.id, l.step)} />
                            {l.label}
                          </label>
                          {at ? <small>{when(at)}</small> : null}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>
      <p className="pt-fine">The portal holds nothing a driver could misuse: no lock codes, load values, customer addresses or pay. When someone leaves, sign out their phone and change the lock codes.</p>
    </Page>
  );
}

/* ---------- Trucks and trailers ---------- */

type UnitDraft = { id: string; kind: UnitKind; label: string; what: string; how: string; specs: { k: string; v?: string }[]; guides: string[]; active: boolean };
const draftFor = (kind: UnitKind, id = ''): UnitDraft => {
  const d = UNIT_DEFAULTS[kind];
  return { id, kind, label: id ? `${d.short} ${id}` : '', what: d.lock.what, how: d.lock.how, specs: d.specs.map((k) => ({ k })), guides: d.guides, active: true };
};
const draftOf = (u: Unit): UnitDraft => ({ id: u.id, kind: u.kind, label: u.label, what: u.lock.what, how: u.lock.how, specs: u.specs, guides: u.guides, active: u.active !== false });

function UnitForm({ unit, onDone }: { unit?: Unit; onDone: () => void }) {
  const [f, setF] = useState<UnitDraft>(() => (unit ? draftOf(unit) : draftFor('flatbed')));
  const [labelTouched, setLabelTouched] = useState(!!unit);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const key = unit?.id ?? 'new';
  const setKind = (kind: UnitKind) => {
    const d = draftFor(kind, f.id);
    setF({ ...d, label: labelTouched ? f.label : d.label, specs: unit ? f.specs : d.specs });
  };
  const setId = (id: string) => setF({ ...f, id, label: labelTouched ? f.label : id ? `${UNIT_DEFAULTS[f.kind].short} ${id}` : '' });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[A-Za-z0-9-]{1,12}$/.test(f.id.trim())) return setErr('Use the unit number painted on it: letters, numbers and dashes.');
    if (!f.label.trim()) return setErr('Add the name drivers see, like Flatbed 201.');
    setBusy(true);
    const r = await actions.saveUnit({
      id: f.id.trim(),
      isNew: !unit,
      kind: f.kind,
      label: f.label.trim(),
      lock: { what: f.what.trim(), how: f.how.trim() },
      guides: f.guides,
      specs: f.specs.map((x) => (x.v?.trim() ? { k: x.k, v: x.v.trim() } : { k: x.k })),
      active: f.active,
    });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    onDone();
  };
  return (
    <form className="pt-form pt-unitform" onSubmit={submit} noValidate>
      <div className="pt-two">
        <div>
          <label htmlFor={`uf-id-${key}`}>Unit number</label>
          <input id={`uf-id-${key}`} value={f.id} disabled={!!unit} onChange={(e) => setId(e.target.value)} placeholder="201" />
        </div>
        <div>
          <label htmlFor={`uf-kind-${key}`}>Kind</label>
          <select id={`uf-kind-${key}`} value={f.kind} onChange={(e) => setKind(e.target.value as UnitKind)}>
            {UNIT_KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label htmlFor={`uf-label-${key}`}>Name drivers see</label>
      <input
        id={`uf-label-${key}`}
        value={f.label}
        onChange={(e) => {
          setLabelTouched(true);
          setF({ ...f, label: e.target.value });
        }}
      />
      <div className="pt-two">
        <div>
          <label htmlFor={`uf-what-${key}`}>Lock</label>
          <input id={`uf-what-${key}`} value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} />
        </div>
        <div>
          <label htmlFor={`uf-how-${key}`}>How a driver gets the code or key</label>
          <input id={`uf-how-${key}`} value={f.how} onChange={(e) => setF({ ...f, how: e.target.value })} />
        </div>
      </div>
      <p className="pt-fine">Never the code itself: drivers get codes from Daniel or David by phone. The lock lines start as the standard answer; change them to match the unit.</p>
      <fieldset className="pt-sub">
        <legend>Specs (leave a blank to show “To fill in”)</legend>
        <div className="pt-two">
          {f.specs.map((x, i) => (
            <div key={x.k}>
              <label htmlFor={`uf-spec-${key}-${i}`}>{x.k}</label>
              <input id={`uf-spec-${key}-${i}`} value={x.v ?? ''} onChange={(e) => setF({ ...f, specs: f.specs.map((y, j) => (j === i ? { k: y.k, v: e.target.value } : y)) })} />
            </div>
          ))}
        </div>
      </fieldset>
      <p className="pt-fine">Guides on its page: {f.guides.map((g) => guideBySlug(g)?.title ?? g).join(', ')}.</p>
      {unit && (
        <label className="pt-check">
          <input type="checkbox" checked={!f.active} onChange={(e) => setF({ ...f, active: !e.target.checked })} />
          Sold or out of service: hide it from drivers (its reports stay)
        </label>
      )}
      {err && (
        <p className="pt-err" role="alert">
          {err}
        </p>
      )}
      <div className="pt-row2">
        <button className="pt-btn red" type="submit" disabled={busy}>
          {busy ? 'Saving…' : unit ? 'Save' : 'Add the unit'}
        </button>
        <button className="pt-btn line" type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function UnitsAdmin() {
  const s = usePortal();
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <Page title="Trucks and trailers" back={{ to: '/portal/office', label: 'Office' }} wide>
      <p className="pt-lede">Each unit gets a page drivers open from its QR sticker: the lock (never the code), its guides, open problems and specs.</p>
      {s.units.length === 0 && <p className="pt-fine">No trucks or trailers yet. Drivers add them as they go, or add them here.</p>}
      {editing === 'new' ? (
        <section className="pt-card">
          <h2>Add a unit</h2>
          <UnitForm onDone={() => setEditing(null)} />
        </section>
      ) : (
        <div className="pt-row2">
          <button className="pt-btn red" type="button" onClick={() => setEditing('new')}>
            <Icon name="truck" /> Add a unit
          </button>
          <Link className="pt-btn line" to="/portal/office/stickers">
            <Icon name="qr" /> Print stickers
          </Link>
        </div>
      )}
      <ul className="pt-peoplecards">
        {[...s.units.filter((u) => u.checked === false), ...s.units.filter((u) => u.checked !== false)].map((u) => (
          <li key={u.id} className={u.active === false ? 'pt-card pt-gone' : u.checked === false ? 'pt-card pt-newunit' : 'pt-card'}>
            <div className="pt-person-hd">
              <span>
                <b>{u.label}</b> {u.sample && <Sample />} {u.active === false && <span className="pt-tbd">Hidden from drivers</span>}{' '}
                {u.checked === false && <span className="pt-tbd">New from {u.addedBy ? nameOf(s, u.addedBy) : 'a driver'}</span>}
                <small>
                  {u.kindLabel} · {u.lock.what} · {u.specs.filter((x) => !x.v).length ? `${u.specs.filter((x) => !x.v).length} specs to fill in` : 'specs filled in'}
                </small>
              </span>
              {editing !== u.id && (
                <span className="pt-wait-btns">
                  {u.checked === false && (
                    <button className="pt-mini pt-keep" type="button" onClick={() => void actions.unitOk(u.id)}>
                      <Icon name="check" size={16} /> Looks right
                    </button>
                  )}
                  <button className="pt-mini" type="button" onClick={() => setEditing(u.id)}>
                    Edit
                  </button>
                </span>
              )}
            </div>
            {u.checked === false && editing !== u.id && <p className="pt-fine">Check the number and kind. Saving an edit checks it too; “Sold or out of service” hides a wrong one.</p>}
            {editing === u.id && <UnitForm unit={u} onDone={() => setEditing(null)} />}
          </li>
        ))}
      </ul>
    </Page>
  );
}

/* ---------- Handbook and sign-off record ---------- */

export function Signoffs() {
  const s = usePortal();
  const demo = useDemo();
  const signers = s.people.filter((p) => p.role !== 'owner' && p.active !== false && !p.pending);
  const [adding, setAdding] = useState(false);
  return (
    <Page title="Rules and sign-offs" back={{ to: '/portal/office', label: 'Office' }} wide>
      <p className="pt-lede">Every signature keeps who signed, the exact version and the time. Change a rule and everyone signs again.</p>
      {!demo && (
        <div className="pt-row2 pt-exports">
          <a className="pt-btn line" href={exportUrl('signoffs')} download>
            <Icon name="file" /> Sign-off record (CSV)
          </a>
        </div>
      )}
      {s.rules.length === 0 ? (
        <p className="pt-fine">No rules yet. Start from the standard handbook below: check each rule, change anything that isn’t how FX4 works, then publish it.</p>
      ) : (
        <div className="pt-tablewrap" tabIndex={0} role="region" aria-label="Sign-offs by person and rule">
          <table className="pt-table">
            <thead>
              <tr>
                <th scope="col">Person</th>
                {s.rules.map((r) => (
                  <th key={r.id} scope="col">
                    {r.title}
                    <small>v{currentVersion(s, r.id).version}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {signers.map((p) => (
                <tr key={p.id}>
                  <th scope="row">{p.name}</th>
                  {s.rules.map((r) => {
                    const cur = currentVersion(s, r.id).version;
                    const last = lastSignoff(s, p.id, r.id);
                    const ok = (last?.version ?? 0) >= cur;
                    return (
                      <td key={r.id} className={ok ? 'pt-ok' : 'pt-need'}>
                        {ok ? (
                          <>
                            <Icon name="check" size={16} /> v{last!.version}
                            <small>{whenDay(last!.at)}</small>
                          </>
                        ) : (
                          <>
                            Needs v{cur}
                            {last && <small>Signed v{last.version}</small>}
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <StarterHandbook />

      <h2 className="pt-h2">{s.rules.length ? 'Change a rule' : 'Write your own rule'}</h2>
      <div className="pt-grid2">
        {s.rules.map((r) => (
          <RuleEditor key={r.id} rule={r.id} />
        ))}
        {adding ? (
          <RuleEditor onDone={() => setAdding(false)} />
        ) : (
          <button className="pt-btn line" type="button" onClick={() => setAdding(true)}>
            <Icon name="shield" /> Add a rule
          </button>
        )}
      </div>
    </Page>
  );
}

// The standard handbook to start from (src/portal/handbook.ts). Nothing here reaches drivers until
// the office publishes a rule; "Use this rule" opens it in the editor, word for word, to change first.
const FROM_STARTER = 'From the standard handbook';
const starterUsed = (s: State, r: StarterRule) =>
  s.rules.some((x) => x.title.trim().toLowerCase() === r.title.toLowerCase()) || s.versions.some((v) => v.note === `${FROM_STARTER}: ${r.title}`);

function StarterHandbook() {
  const s = usePortal();
  const [using, setUsing] = useState<string | null>(null);
  const left = STARTER_HANDBOOK.filter((r) => !starterUsed(s, r)).length;
  const [open, setOpen] = useState(left > 0);
  const download = () => {
    const url = URL.createObjectURL(new Blob([starterText()], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'FX4 starter handbook (draft).txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className="pt-starter" aria-labelledby="pt-starter-h">
      <h2 className="pt-h2" id="pt-starter-h">
        Standard handbook <Std />
      </h2>
      <p>
        {STARTER_HANDBOOK.length} rules in plain words, built on the federal rules and common fleet practice. Read each one, change anything that isn’t how FX4 works, then
        publish it.
        {left < STARTER_HANDBOOK.length && ` ${STARTER_HANDBOOK.length - left} already in the handbook.`}
      </p>
      <p className="pt-note">
        <b>Drivers don’t see any of this</b> until you publish a rule. Have FX4’s lawyer read it first.
      </p>
      <div className="pt-row2 pt-exports">
        <button className="pt-btn line" type="button" onClick={download}>
          <Icon name="file" /> Download it for the lawyer
        </button>
        <button className="pt-btn line" type="button" aria-expanded={open} aria-controls="pt-starter-list" onClick={() => setOpen(!open)}>
          {open ? 'Hide the standard handbook' : 'Show the standard handbook'}
        </button>
      </div>
      {open && (
        <ol className="pt-starter-list" id="pt-starter-list">
          {STARTER_HANDBOOK.map((r, i) => {
            const used = starterUsed(s, r);
            return (
              <li key={r.id} className="pt-card">
                <h3>
                  {i + 1}. {r.title}
                </h3>
                <ul>
                  {r.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <p className="pt-fine">Source: {r.source}</p>
                {r.ask && (
                  <div className="pt-starter-ask">
                    <b>Only FX4 can answer</b>
                    <ul>
                      {r.ask.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {used ? (
                  <p className="pt-signed">
                    <Icon name="check" size={20} /> In the handbook
                  </p>
                ) : using === r.id ? (
                  <RuleEditor start={{ id: r.id, title: r.title, points: r.points, note: `${FROM_STARTER}: ${r.title}` }} onDone={() => setUsing(null)} />
                ) : (
                  <button className="pt-btn line" type="button" onClick={() => setUsing(r.id)}>
                    Use this rule
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// Edit a rule's wording, or write a new one. Saving publishes a new version for everyone to sign.
function RuleEditor({ rule, start, onDone }: { rule?: string; start?: { id: string; title: string; points: string[]; note: string }; onDone?: () => void }) {
  const s = usePortal();
  const cur = s.rules.find((r) => r.id === rule);
  const [title, setTitle] = useState(cur?.title ?? start?.title ?? '');
  const [text, setText] = useState(cur?.points.join('\n') ?? start?.points.join('\n') ?? '');
  const [note, setNote] = useState(start?.note ?? '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const key = rule ?? (start ? `starter-${start.id}` : 'new');
  const history = rule ? s.versions.filter((v) => v.rule === rule).sort((a, b) => b.version - a.version) : [];
  const next = rule ? currentVersion(s, rule).version + 1 : 1;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const points = text.split('\n').map((x) => x.trim()).filter(Boolean);
    if (!title.trim() || !points.length) return setErr('Give the rule a title and at least one line.');
    if (rule && !note.trim()) return setErr('Say what changed, so drivers see it when they sign again.');
    setBusy(true);
    const r = await actions.saveRule({ rule, title: title.trim(), points, note: note.trim() });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setNote('');
    setErr('');
    onDone?.();
  };
  return (
    <form className="pt-card pt-form" onSubmit={submit} noValidate>
      <h3>{cur?.title ?? (start ? 'Check it, then publish' : 'New rule')}</h3>
      {start && <p className="pt-fine">Change any line that isn’t how FX4 works. Publishing puts it in front of every driver to sign.</p>}
      <label htmlFor={`re-title-${key}`}>Title</label>
      <input id={`re-title-${key}`} value={title} onChange={(e) => setTitle(e.target.value)} />
      <label htmlFor={`re-text-${key}`}>The rule, one point per line</label>
      <textarea id={`re-text-${key}`} rows={start ? Math.min(14, start.points.length * 2 + 1) : 4} value={text} onChange={(e) => setText(e.target.value)} />
      <label htmlFor={`re-note-${key}`}>{rule ? 'What changed?' : 'Note (optional)'}</label>
      <input id={`re-note-${key}`} value={note} onChange={(e) => setNote(e.target.value)} placeholder={rule ? 'Example: new fuel card rule' : 'First version'} />
      {err && (
        <p className="pt-err" role="alert">
          {err}
        </p>
      )}
      <div className="pt-row2">
        <button className="pt-btn line" type="submit" disabled={busy}>
          {busy ? 'Publishing…' : `Publish version ${next}`}
        </button>
        {onDone && (
          <button className="pt-btn line" type="button" onClick={onDone}>
            Cancel
          </button>
        )}
      </div>
      {history.length > 0 && (
        <ul className="pt-history">
          {history.map((v) => (
            <li key={v.version}>
              <span className="mono">v{v.version}</span> {whenDay(v.at)} · {v.note}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

/* ---------- Problems board ---------- */

const FILTERS = ['Not fixed', ...REPORT_STATUSES, 'All'] as const;

export function Maintenance() {
  const s = usePortal();
  const demo = useDemo();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Not fixed');
  // Urgent reports still open come first, then everything else, newest first.
  const list = s.reports
    .filter((r) => (filter === 'All' ? true : filter === 'Not fixed' ? r.status !== 'Fixed' : r.status === filter))
    .sort((a, b) => Number(b.urgent && b.status === 'Open') - Number(a.urgent && a.status === 'Open') || b.at - a.at);
  return (
    <Page title="Problems" back={{ to: '/portal/office', label: 'Office' }} wide>
      <div className="pt-row2 pt-exports">
        <Link className="pt-btn line" to="/portal/office/log">
          <Icon name="phone" /> Log a phoned-in problem
        </Link>
      </div>
      <ul className="pt-unitgrid">
        {s.units
          .filter((u) => u.active !== false)
          .map((u) => {
            const st = unitStatus(s, u);
            return (
              <li key={u.id}>
                <Link to={`/portal/unit/${u.id}`}>
                  <b>{u.label}</b>
                  <small>
                    {u.kindLabel}
                    {u.sample && (
                      <>
                        {' · '}
                        <Sample />
                      </>
                    )}
                  </small>
                  <span className={cls(st)}>{st}</span>
                </Link>
              </li>
            );
          })}
      </ul>

      <h2 className="pt-h2">Reports</h2>
      <div className="pt-filter" role="group" aria-label="Show reports">
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="pt-fine">{s.reports.length ? 'No reports here.' : 'No problems reported yet. Drivers send them from their phones, and they show up here right away. If one calls a problem in, tap Log a phoned-in problem.'}</p>
      ) : (
        <ul className="pt-reportcards">
          {list.map((r) => {
            const keep = keepUntil(r);
            return (
              <li key={r.id} className={r.urgent && r.status === 'Open' ? 'pt-card urgent' : 'pt-card'}>
                <div className="pt-person-hd">
                  <span>
                    <b>
                      {unitOf(s, r.unit)?.label ?? r.unit} · {r.kind}
                    </b>
                    {r.urgent && <span className="pt-urgent">Urgent</span>} {r.sample && <Sample />}
                    <small>
                      {nameOf(s, r.by)} · {when(r.at)} · {r.photos} {r.photos === 1 ? 'photo' : 'photos'}
                      {r.phoned ? ` · phoned in${r.loggedBy ? `, typed by ${r.loggedBy}` : ''}` : ''}
                    </small>
                  </span>
                  <span className={cls(r.status)}>{r.status}</span>
                </div>
                <p>{r.text}</p>
                {r.photoIds && r.photoIds.length > 0 && (
                  <div className="pt-thumbs">
                    {r.photoIds.map((pid, i) => (
                      <a key={pid} href={photoUrl(pid)} target="_blank" rel="noreferrer">
                        <img src={photoUrl(pid)} alt={`Photo ${i + 1} of ${r.photoIds!.length} from ${nameOf(s, r.by)}`} loading="lazy" />
                      </a>
                    ))}
                  </div>
                )}
                <label className="pt-inline">
                  Status
                  <select value={r.status} onChange={(e) => void actions.setStatus(r.id, e.target.value as ReportStatus)}>
                    {REPORT_STATUSES.map((st) => (
                      <option key={st}>{st}</option>
                    ))}
                  </select>
                </label>
                <p className="pt-fine pt-keep-line">Keep until {whenDay(keep.at)}</p>
              </li>
            );
          })}
        </ul>
      )}
      <p className="pt-fine">
        How long FX4 keeps each report, at least: crashes 3 years (49 CFR 390.15), roadside inspections 12 months (396.9(d)), everything else 3 months, like a daily inspection report
        (396.11). Nothing here can be deleted.
      </p>
      {!demo && (
        <div className="pt-row2 pt-exports">
          <a className="pt-btn line" href={exportUrl('reports')} download>
            <Icon name="file" /> Every report (CSV)
          </a>
        </div>
      )}
    </Page>
  );
}
