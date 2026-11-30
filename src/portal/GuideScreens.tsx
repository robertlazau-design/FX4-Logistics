// The guide list and one guide: numbered steps, each with its photo and a line of context, plus
// the tiedown calculator on "Secure the load". Live, a step without its photo yet shows no
// photo spot; the demo shows the labeled frame so Daniel sees what's still to shoot.
import { useId, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { GUIDES, guideBySlug, minTiedowns, type Guide } from './guides';
import { actions, useMeta, usePortal, viewer } from './store';
import { CallDavid, Icon, Page, PhotoSlot } from './ui';
import { FromFx4, guideKey, stepKey } from './answers';

const REPORT_LABEL: Partial<Record<NonNullable<Guide['report']>, string>> = {
  Crash: 'Report the crash',
  Breakdown: 'Report the breakdown',
  'Roadside inspection': 'Report the inspection',
};

const GROUPS: Guide['group'][] = ['Right now', 'Every day', 'Equipment', 'On the road', 'Paperwork'];

export function GuideList() {
  const m = useMeta();
  return (
    <Page title="Guides" kicker="Step by step">
      {GROUPS.map((group) => (
        <section key={group} aria-labelledby={`g-${group}`}>
          <h2 className="pt-h2" id={`g-${group}`}>
            {group}
          </h2>
          <ul className="pt-list">
            {GUIDES.filter((g) => g.group === group).map((g) => (
              <li key={g.slug}>
                <Link to={`/portal/guides/${g.slug}`} className={g.urgent ? 'urgent' : undefined}>
                  <Icon name={g.icon} />
                  <span>
                    <b>{g.title}</b>
                    <small>{g.summary}</small>
                  </span>
                  <Icon name="chevron" size={20} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {m.mode !== 'live' && !m.practice && <p className="pt-fine">Photos for each step get taken on FX4’s own trucks. Videos can go in the same spots later.</p>}
    </Page>
  );
}

export function GuidePage() {
  const { slug } = useParams();
  const g = guideBySlug(slug);
  const s = usePortal();
  const m = useMeta();
  const demo = m.mode !== 'live' && !m.practice;
  const mine = g ? s.feedback.find((f) => f.guide === g.slug && f.by === viewer(s)) : undefined;
  if (!g)
    return (
      <Page title="Guide not found" back={{ to: '/portal/guides', label: 'Guides' }}>
        <p>That guide isn’t here. Try the guide list, or call David.</p>
        <CallDavid block />
      </Page>
    );
  return (
    <Page title={g.title} back={{ to: '/portal/guides', label: 'Guides' }} kicker={g.group}>
      <p className="pt-lede">{g.summary}</p>
      {g.urgent && <CallDavid block />}
      {g.intro && <p>{g.intro}</p>}
      {g.calculator && <Calculator />}
      <ol className="pt-steps">
        {g.steps.map((st, i) => (
          <li key={st.title} className={st.img || demo ? 'pt-step' : 'pt-step no-photo'}>
            {st.img ? <img className="pt-stepimg" src={st.img} alt={st.photo} loading="lazy" /> : demo && <PhotoSlot caption={st.photo} />}
            <div className="pt-step-body">
              <span className="pt-step-n" aria-hidden="true">
                Step {i + 1}
              </span>
              <h2>{st.title}</h2>
              <p>{st.text}</p>
              {st.note && (
                <p className="pt-note">
                  <b>{st.note.label}:</b> {st.note.text}
                </p>
              )}
              {st.daniel && <FromFx4 className="pt-fx4 pt-step-fx4" k={stepKey(g, st)} daniel={st.daniel} std={st.std} hold={st.hold} />}
            </div>
          </li>
        ))}
      </ol>
      {g.report && (
        <Link className="pt-btn red block" to="/portal/report" state={{ kind: g.report }}>
          <Icon name="camera" /> {REPORT_LABEL[g.report] ?? 'Report it'}
        </Link>
      )}
      {g.after && <p>{g.after}</p>}
      {g.links && (
        <ul className="pt-links">
          {g.links.map((l) => (
            <li key={l.href}>
              <a href={l.href} target="_blank" rel="noopener noreferrer">
                {l.label} <span className="sr">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {g.fx4 && <FromFx4 k={guideKey(g)} daniel={g.fx4} std={g.fx4Std} hold={g.fx4Hold} />}
      <p className="pt-source">Based on: {g.source}</p>

      <div className="pt-card pt-stuck">
        <h2>Still stuck?</h2>
        <CallDavid block />
        <div className="pt-helped" aria-live="polite">
          {!mine ? (
            <>
              <span>Did this guide help?</span>
              <button type="button" onClick={() => actions.feedback(g.slug, true)}>
                Yes
              </button>
              <button type="button" onClick={() => actions.feedback(g.slug, false)}>
                Not really
              </button>
            </>
          ) : (
            <span>{mine.helped ? 'Thanks. Good to know.' : 'Thanks. This shows on the office side so the guide gets fixed.'}</span>
          )}
        </div>
      </div>
    </Page>
  );
}

// 49 CFR 393.110 minimum tiedowns and 393.106(d) working load limit, for one article. Some
// loads have their own federal rules (part 393, subpart I) that this count doesn't cover, so
// those go to their rule and to David instead of a number.
const LOADS = [
  { id: 'general', label: 'General freight' },
  { id: 'logs', label: 'Logs', rule: '49 CFR 393.116' },
  { id: 'coils', label: 'Metal coils, 5,000 lb or more', rule: '49 CFR 393.120' },
  { id: 'machinery', label: 'Machinery or a vehicle, 10,000 lb or more', rule: '49 CFR 393.130' },
  { id: 'other', label: 'Something else with its own rules (lumber, paper rolls, concrete pipe, cars, boulders)', rule: '49 CFR part 393, subpart I' },
] as const;

function Calculator() {
  const id = useId();
  const [what, setWhat] = useState<(typeof LOADS)[number]['id']>('general');
  const [len, setLen] = useState('');
  const [lb, setLb] = useState('');
  const [blocked, setBlocked] = useState(false);
  const L = parseFloat(len);
  const W = parseFloat(lb);
  const n = minTiedowns(L, W, blocked);
  const special = LOADS.find((x) => x.id === what && 'rule' in x) as { label: string; rule: string } | undefined;
  return (
    <div className="pt-card pt-calc">
      <h2>Tiedown calculator</h2>
      <label htmlFor={`${id}-what`}>What’s the load?</label>
      <select id={`${id}-what`} className="pt-calc-what" value={what} onChange={(e) => setWhat(e.target.value as typeof what)}>
        {LOADS.map((x) => (
          <option key={x.id} value={x.id}>
            {x.label}
          </option>
        ))}
      </select>
      {special ? (
        <div className="pt-calc-out" aria-live="polite">
          <p>
            <b>{special.label.split(',')[0]}</b> {what === 'other' ? 'loads have' : 'have'} their own federal tiedown rules ({special.rule}). This calculator doesn’t cover them.
          </p>
          <p>Ask David how FX4 secures this load before you strap it.</p>
          <CallDavid block />
        </div>
      ) : (
        <>
          <div className="pt-calc-in">
            <div>
              <label htmlFor={`${id}-l`}>Length (feet)</label>
              <input id={`${id}-l`} inputMode="decimal" value={len} onChange={(e) => setLen(e.target.value)} />
            </div>
            <div>
              <label htmlFor={`${id}-w`}>Weight (lb)</label>
              <input id={`${id}-w`} inputMode="decimal" value={lb} onChange={(e) => setLb(e.target.value)} />
            </div>
          </div>
          <label className="pt-check">
            <input type="checkbox" checked={blocked} onChange={(e) => setBlocked(e.target.checked)} />
            Blocked from moving forward (headerboard, bulkhead or other cargo)
          </label>
          <div className="pt-calc-out" aria-live="polite">
            {n > 0 ? (
              <>
                <p className="pt-calc-big">
                  At least <b>{n}</b> {n === 1 ? 'tiedown' : 'tiedowns'}
                </p>
                <p>
                  Their working load limits must add up to at least <b>{Math.ceil(W / 2).toLocaleString('en-US')} lb</b> (half the weight).
                </p>
              </>
            ) : (
              <p>Enter the length and weight of one piece.</p>
            )}
          </div>
          <p className="pt-fine">Federal minimums for general freight (49 CFR 393.110).</p>
        </>
      )}
    </div>
  );
}
