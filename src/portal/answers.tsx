// FX4's answers. Every spot only FX4 can answer has a key. Until Daniel answers, the portal shows
// the industry-standard answer tagged "Standard, to confirm", or "From Daniel" where there's no
// standard answer. The answers drivers act on after a crash (`hold`) stay hidden
// from drivers until Daniel confirms them: they see "ask David" instead. The office keeps or
// changes each answer on Questions for Daniel; the newest one wins and every one is kept.
import { GUIDES, type Guide, type Step } from './guides';
import { START_STEPS } from './Start';
import { useMeta, usePortal } from './store';
import { Std, Tbd } from './ui';

export type Ask = { key: string; q: string; std?: string; hold?: boolean; where?: { to: string; label: string } };

const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

export const startKey = (id: string) => `start.${id}`;
export const stepKey = (g: Pick<Guide, 'slug'>, st: Pick<Step, 'title'>) => `guide.${g.slug}.${slug(st.title)}`;
export const guideKey = (g: Pick<Guide, 'slug'>) => `guide.${g.slug}`;

// Questions that aren't tied to one guide step. Some are answered by doing (adding units, the
// handbook), so they point there instead of taking a written answer.
export const OTHER_ASKS: { group: string; items: Ask[] }[] = [
  {
    group: 'Trucks and trailers',
    items: [
      { key: 'q.units', q: 'The real unit list: each truck and trailer number and type.', where: { to: '/portal/office/units', label: 'Drivers add them as they go; check them on Trucks and trailers' } },
      { key: 'q.lock', q: 'Which lock is on each trailer (kingpin, gladhand or door padlock).', std: 'A kingpin lock on every parked trailer, plus a padlock or seal on van doors.' },
      { key: 'q.tandems', q: 'Which trailers have sliding tandems.', std: 'Most dry vans have sliding tandems; most flatbeds and step decks have fixed or spread axles.' },
      {
        key: 'q.specs',
        q: 'Specs for each unit: length, axles, empty weight and plate for trailers; make and year, plate, ELD and fuel card for trucks.',
        where: { to: '/portal/office/units', label: 'Fill them in on each unit, any time' },
      },
    ],
  },
  {
    group: 'Office and rules',
    items: [
      {
        key: 'q.testing',
        q: 'FX4’s drug and alcohol testing policy, for the rules.',
        std: 'The federal rules as written (49 CFR part 382): tests before hire, at random, after certain crashes, on reasonable suspicion, and before and after a return to duty, plus a Clearinghouse check before hire and every year.',
      },
      { key: 'q.handbook', q: 'The handbook and the sign-off wording, reviewed by FX4’s lawyer.', where: { to: '/portal/office/sign-offs', label: 'Add it on Rules and sign-offs once the lawyer has read it' } },
      {
        key: 'q.ifta',
        q: 'Does FX4 file IFTA fuel tax reports? It changes which fuel records drivers keep.',
        std: 'Yes. An interstate truck over 26,000 lb, or with 3 or more axles, needs an IFTA license. Drivers keep every fuel receipt; the ELD tracks miles by state.',
      },
      {
        key: 'q.top10',
        q: 'The 10 things drivers call about most. They become the next guides.',
        std: 'Load details and appointment changes, waits at the dock, unloading fees, breakdowns, fuel card problems, ELD problems, where to park, paperwork and home time.',
      },
    ],
  },
];

export const startAsks = (): Ask[] => START_STEPS.filter((st) => st.daniel).map((st) => ({ key: startKey(st.id), q: `${st.title}: ${st.daniel}`, std: st.std, hold: st.hold }));

export const guideAsks = () =>
  GUIDES.map((g) => ({
    guide: g,
    items: [
      ...g.steps.filter((st) => st.daniel).map((st): Ask => ({ key: stepKey(g, st), q: `${st.title}: ${st.daniel}`, std: st.std, hold: st.hold })),
      ...(g.fx4 ? [{ key: guideKey(g), q: g.fx4, std: g.fx4Std, hold: g.fx4Hold }] : []),
    ],
  })).filter((x) => x.items.length > 0);

export const allAsks = (): Ask[] => [...startAsks(), ...guideAsks().flatMap((x) => x.items), ...OTHER_ASKS.flatMap((x) => x.items)];

// What the office still has to look at: standard answers to confirm, and questions with none.
export function askCounts(answers: Record<string, unknown> = {}) {
  const left = allAsks().filter((a) => !a.where && !answers[a.key]);
  const confirm = left.filter((a) => a.std).length;
  return { confirm, open: left.length - confirm, answered: allAsks().filter((a) => answers[a.key]).length };
}

// One spot on a driver screen: FX4's answer, or until Daniel gives one, the usual answer. Drivers
// never see the office's notes ("Standard, to confirm", "From Daniel"): those show only to the
// office, so Daniel can see what's left. A question with no usual answer shows drivers nothing.
export function FromFx4({ k, daniel, std, hold, className = 'pt-fx4' }: { k: string; daniel: string; std?: string; hold?: boolean; className?: string }) {
  const s = usePortal();
  const office = useMeta().session.kind === 'office';
  const a = s.answers?.[k];
  if (a?.mode === 'change' || (a?.mode === 'keep' && std))
    return (
      <p className={className}>
        <span className="pt-fx4tag">FX4</span> {a.mode === 'change' ? a.text : std}
      </p>
    );
  if (!office) {
    if (std && hold)
      return (
        <p className={className}>
          <b>Ask David.</b> FX4’s own steps for this are on the way.
        </p>
      );
    if (std)
      return (
        <p className={className}>
          <span className="pt-usual">Usually</span> {std} <span className="pt-unsure">Not sure? Ask David.</span>
        </p>
      );
    return null;
  }
  if (std)
    return (
      <p className={className}>
        <Std /> {std}
        {hold && <small className="pt-hold"> Drivers see “ask David” here until you confirm it on Questions for Daniel.</small>}
      </p>
    );
  return (
    <p className={className}>
      <Tbd>From Daniel</Tbd> {daniel}
    </p>
  );
}
