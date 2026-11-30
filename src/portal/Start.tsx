// "New here? Start here": a new driver's first week, in order. Only two steps can be ticked
// on this phone (name picked, rules signed); the rest are things to read or do. Anything only
// FX4 can answer shows as "From Daniel" and also appears on the office's questions list.
import { Link } from 'react-router-dom';
import { OFFICE } from './data';
import { guideBySlug } from './guides';
import { toSign, usePortal, type State } from './store';
import { CallDavid, Icon, Page } from './ui';
import { FromFx4, startKey } from './answers';

export type StartStep = {
  id: string;
  title: string;
  text: string;
  to?: { href: string; label: string };
  guides?: string[];
  call?: boolean;
  daniel?: string;
  std?: string; // industry-standard answer until Daniel confirms
  hold?: boolean; // drivers see "ask David" until Daniel confirms (see guides.ts)
  done?: (s: State) => boolean;
};

export const START_STEPS: StartStep[] = [
  {
    id: 'name',
    title: 'Sign in on your phone',
    text: 'Pick your name and type the code we text you. Once per phone, no password. It goes on the rules you sign and the problems you report.',
    to: { href: '/portal/me', label: 'Sign in' },
    done: (s) => !!s.me,
  },
  {
    id: 'rules',
    title: 'Read and sign the rules',
    text: 'FX4 keeps which version you signed and when.',
    to: { href: '/portal/rules', label: 'Go to the rules' },
    done: (s) => !!s.me && toSign(s, s.me).length === 0,
  },
  {
    id: 'phone',
    title: 'Pull over before you use the portal',
    text: 'Federal rules ban holding a phone or texting while you drive, and that includes sitting in traffic. Read guides before you roll or once you’re parked.',
  },
  {
    id: 'david',
    title: 'Save David’s number',
    text: 'Dispatch, for lock codes, loads and problems. Save it in your phone now.',
    call: true,
    daniel: 'Who to call when David doesn’t answer, and after hours.',
    std: 'Call Daniel. A crash with someone hurt, a fire or a blocked road: 911 first.',
  },
  {
    id: 'first-load',
    title: 'Before your first load',
    text: 'You can’t drive for FX4 until the office has your negative pre-employment drug test result.',
    daniel: 'What to bring on day one, and who sets up your ELD login and fuel card.',
    std: 'Your CDL, DOT medical card and papers for your I-9 (like a passport, or your license plus Social Security card), and a voided check for direct deposit. David sets up your ELD login and gives you the fuel card.',
  },
  {
    id: 'yard',
    title: 'Find the yard',
    text: `${OFFICE.address}.`,
    daniel: 'Where trucks and trailers park, the gate, and getting in after hours.',
    std: 'In FX4’s fenced yard at the warehouse. The gate code comes from David by phone, like lock codes, and is never written down.',
  },
  {
    id: 'units',
    title: 'Meet your truck and trailer',
    text: 'Scan the sticker on the landing-gear post or inside the driver’s door: the lock, the guides and the specs.',
    to: { href: '/portal/units', label: 'Scan my trailer' },
  },
  {
    id: 'everyday',
    title: 'Read the everyday guides',
    text: 'What you’ll do on every load.',
    guides: ['pre-trip', 'hours', 'paperwork', 'fuel', 'receipts', 'shipper'],
  },
  {
    id: 'wrong',
    title: 'Know what to do when it goes wrong',
    text: 'Read these once now, so the first time isn’t on the shoulder.',
    guides: ['accident', 'breakdown', 'inspection', 'eld'],
  },
  {
    id: 'pay',
    title: 'Pay and home time',
    text: 'How you get paid, and how to ask for time off.',
    daniel: 'When payday is, how pay is worked out, and how to ask for time off.',
    std: 'Weekly, by direct deposit, for the week before. Pay is by the mile. Ask David for time off at least two weeks ahead.',
    hold: true,
  },
];

export default function StartHere() {
  const s = usePortal();
  return (
    <Page title="New here? Start here" kicker="Your first week at FX4" back={{ to: '/portal', label: 'Home' }}>
      <p className="pt-lede">What new FX4 drivers ask in their first week, in order. Can’t find something? Call David.</p>
      <ol className="pt-start">
        {START_STEPS.map((st, i) => {
          const done = st.done?.(s) ?? false;
          return (
            <li key={st.id} className={done ? 'pt-done-step' : undefined}>
              <span className="pt-start-n" aria-hidden="true">
                {done ? <Icon name="check" size={18} /> : i + 1}
              </span>
              <div className="pt-start-b">
                <h2>
                  {st.title}
                  {done && <span className="sr"> (done on this phone)</span>}
                </h2>
                <p>{st.text}</p>
                {st.daniel && <FromFx4 k={startKey(st.id)} daniel={st.daniel} std={st.std} hold={st.hold} />}
                {st.call && <CallDavid block />}
                {st.to && !done && (
                  <Link className="pt-btn line" to={st.to.href}>
                    {st.to.label}
                  </Link>
                )}
                {st.guides && (
                  <ul className="pt-list pt-list-tight">
                    {st.guides.map((slug) => {
                      const g = guideBySlug(slug)!;
                      return (
                        <li key={slug}>
                          <Link to={`/portal/guides/${slug}`} className={g.urgent ? 'urgent' : undefined}>
                            <Icon name={g.icon} />
                            <span>
                              <b>{g.title}</b>
                            </span>
                            <Icon name="chevron" size={20} />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="pt-source">Based on: drug test before the first load, 49 CFR 382.301. Phones while driving, 49 CFR 392.80 and 392.82.</p>
    </Page>
  );
}
