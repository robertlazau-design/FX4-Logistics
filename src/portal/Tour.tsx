// The tour on screen: everything but the circled spot is dimmed and can't be tapped, a red ring
// pulses round the button to tap, a big arrow bounces at it, and a card says what to do in one or
// two sentences. Motion follows the site's rules: only transform and opacity move, and with
// "reduce motion" on, the ring and arrow hold still and the card just appears.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { endPractice, startPractice, useMeta } from './store';
import { findTarget, tour, TOURS, TOUR_START, useTour, type TourStep } from './tours';
import { Icon } from './ui';

type Box = { x: number; y: number; w: number; h: number };
const PAD = 8;
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Where the circled element is, kept up to date while the page scrolls or the screen turns.
function useTargetBox(step: TourStep | undefined, key: string) {
  const [box, setBox] = useState<Box | null>(null);
  const [lost, setLost] = useState(false);
  const found = useRef<HTMLElement | null>(null);
  useEffect(() => {
    setBox(null);
    setLost(false);
    found.current = null;
    if (!step?.target) return;
    let el: HTMLElement | null = null;
    let raf = 0;
    // Scroll the target into view, and again if something else moved the page in the first few
    // seconds (a new screen jumps to the top and takes focus right after the tour opens it).
    let scrolls = 0;
    let lastScroll = 0;
    let foundAt = 0;
    const start = performance.now();
    const tick = () => {
      if (!el || !el.isConnected) {
        el = findTarget(step.target!);
        found.current = el;
        if (!el && performance.now() - start > 5000) return setLost(true);
      }
      if (el) {
        const r = el.getBoundingClientRect();
        const now = performance.now();
        if (!foundAt) foundAt = now;
        const off = r.top < 0 || r.bottom > innerHeight;
        if (scrolls === 0 || (off && scrolls < 4 && now - foundAt < 3000 && now - lastScroll > 700)) {
          scrolls++;
          lastScroll = now;
          el.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
        }
        setBox((b) => {
          const n = { x: Math.round(r.left - PAD), y: Math.round(r.top - PAD), w: Math.round(r.width + PAD * 2), h: Math.round(r.height + PAD * 2) };
          return b && b.x === n.x && b.y === n.y && b.w === n.w && b.h === n.h ? b : n;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step, key]);
  return { box, lost, found };
}

export function TourLayer() {
  const at = useTour();
  const m = useMeta();
  const nav = useNavigate();
  const loc = useLocation();
  const steps = at ? TOURS[at.name] : [];
  const step = at ? steps[at.i] : undefined;
  const key = at ? `${at.name}-${at.i}` : '';
  const { box, lost, found } = useTargetBox(step, key + loc.pathname);
  const card = useRef<HTMLDivElement>(null);

  // A tour without its practice copy (a reload after leaving practice): stop it.
  useEffect(() => {
    if (at && m.mode !== 'loading' && m.practice !== at.name) tour.stop();
  }, [at, m.mode, m.practice]);

  // Go to the step's screen when the tour moves on by itself.
  useEffect(() => {
    if (step?.path && loc.pathname !== step.path) nav(step.path);
    // only when the step changes, not on every move the trainee makes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Tapping (or changing) the circled element moves the tour on, once the screen has answered.
  useEffect(() => {
    if (!step?.target || (step.do !== 'tap' && step.do !== 'change')) return;
    const ev = step.do === 'change' ? 'change' : 'click';
    // One tap moves on once: tapping a label also clicks its box, which mustn't skip a step.
    let fired = false;
    const on = (e: Event) => {
      const el = found.current;
      if (fired || !el || !el.contains(e.target as Node)) return;
      fired = true;
      window.setTimeout(() => tour.next(), step.do === 'change' ? 500 : 450);
    };
    document.addEventListener(ev, on, true);
    return () => document.removeEventListener(ev, on, true);
  }, [step, key, found]);

  function leave() {
    if (!at) return;
    const name = at.name;
    tour.stop();
    void endPractice().then(() => nav(TOUR_START[name]));
  }
  function again() {
    if (!at) return;
    const name = at.name;
    startPractice(name);
    tour.start(name);
    nav(TOUR_START[name]);
  }
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && leave();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  });

  useLayoutEffect(() => {
    card.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [key]);

  if (!at || !step || m.practice !== at.name) return null;

  const last = at.i === steps.length - 1;
  const acts = step.target && !lost && step.do && step.do !== 'look';
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;
  const vw = typeof window === 'undefined' ? 400 : window.innerWidth;
  const hole = step.target && !lost ? box : null;
  // The card sits where it won't cover the circled spot.
  const top = hole ? hole.y + hole.h / 2 > vh * 0.52 : false;
  const arrowUp = hole ? hole.y + hole.h + 74 < vh : true;

  return (
    <div className="tour" aria-live="polite">
      {hole ? (
        <>
          <div className="tour-dim" style={{ top: 0, left: 0, right: 0, height: Math.max(0, hole.y) }} />
          <div className="tour-dim" style={{ top: hole.y + hole.h, left: 0, right: 0, bottom: 0 }} />
          <div className="tour-dim" style={{ top: hole.y, left: 0, width: Math.max(0, hole.x), height: hole.h }} />
          <div className="tour-dim" style={{ top: hole.y, left: hole.x + hole.w, right: 0, height: hole.h }} />
          {!acts && <div className="tour-shield" style={{ top: hole.y, left: hole.x, width: hole.w, height: hole.h }} />}
          <div key={key} className="tour-ring" style={{ width: hole.w, height: hole.h, transform: `translate(${hole.x}px, ${hole.y}px)` }} />
          {acts && (
            <div
              key={`a-${key}`}
              className={arrowUp ? 'tour-arrow' : 'tour-arrow down'}
              style={{ transform: `translate(${Math.min(Math.max(hole.x + hole.w / 2 - 28, 8), vw - 64)}px, ${arrowUp ? hole.y + hole.h + 6 : hole.y - 62}px)` }}
              aria-hidden="true"
            >
              <svg viewBox="0 0 56 56" width="56" height="56">
                <path d="M28 4 50 30H36v22H20V30H6Z" />
              </svg>
            </div>
          )}
        </>
      ) : (
        <div className="tour-dim" style={{ inset: 0 }} />
      )}

      <div ref={card} key={`c-${key}`} className={top ? 'tour-card top' : 'tour-card'} role="dialog" aria-label="Practice tour">
        <div className="tour-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${(at.i + 1) / steps.length})` }} />
        </div>
        <p className="tour-count">
          {at.name === 'office' ? 'Office' : 'Driver'} practice · {at.i + 1} of {steps.length}
          {step.chapter ? ` · ${step.chapter}` : ''}
        </p>
        <h2 tabIndex={-1}>{step.title}</h2>
        <p>{step.text}</p>
        {acts && step.do !== 'type' && (
          <p className="tour-do">
            <Icon name="check" size={18} /> {step.do === 'change' ? 'Change the circled box' : 'Tap the button in the red circle'}
          </p>
        )}
        <div className="tour-btns">
          {last ? (
            <>
              <button className="pt-btn red" type="button" onClick={leave}>
                Leave practice
              </button>
              <button className="pt-btn line" type="button" onClick={again}>
                Do it again
              </button>
            </>
          ) : (
            <>
              {at.i > 0 && (
                <button className="pt-btn line" type="button" onClick={tour.back}>
                  Back
                </button>
              )}
              <button className={acts && step.do !== 'type' ? 'pt-btn line' : 'pt-btn red'} type="button" onClick={tour.next}>
                {at.i === 0 ? 'Start' : acts && step.do !== 'type' ? 'Skip' : 'Next'}
              </button>
            </>
          )}
        </div>
        {!last && (
          <button className="tour-leave" type="button" onClick={leave}>
            Leave practice
          </button>
        )}
      </div>
    </div>
  );
}

// Shown on every screen of the practice copy, so it's never mistaken for the real thing.
export function PracticeBar() {
  const m = useMeta();
  const at = useTour();
  const nav = useNavigate();
  if (!m.practice) return null;
  const who = m.practice;
  return (
    <aside className="pt-practice" aria-label="Practice copy">
      <div className="pt-demo-in">
        <span>
          <b>Practice copy.</b> Made-up drivers and trucks. Nothing here is real or sent.
        </span>
        <span className="pt-demo-tools">
          {!at && (
            <button type="button" onClick={() => (tour.start(who), nav(TOUR_START[who]))}>
              Start the tour
            </button>
          )}
          <button type="button" onClick={() => (tour.stop(), void endPractice().then(() => nav(TOUR_START[who])))}>
            Leave practice
          </button>
        </span>
      </div>
    </aside>
  );
}

// The button that starts a tour: "Show me how".
// Whether this browser has started a side's tour, so the office's setup checklist can tick it off.
const TAKEN = (who: 'office' | 'driver') => `fx4-portal-tour-taken-${who}`;
export function tourTaken(who: 'office' | 'driver') {
  try {
    return localStorage.getItem(TAKEN(who)) === '1';
  } catch {
    return false;
  }
}

// `plain` draws just the label, for a button inside a card; `onStart` lets that card close itself.
export function TourButton({
  who,
  label,
  sub = '',
  className = 'pt-alert tour-cta',
  plain = false,
  onStart,
}: {
  who: 'office' | 'driver';
  label: string;
  sub?: string;
  className?: string;
  plain?: boolean;
  onStart?: () => void;
}) {
  const nav = useNavigate();
  const m = useMeta();
  if (m.practice) return null;
  const go = () => {
    try {
      localStorage.setItem(TAKEN(who), '1');
    } catch {
      /* private browsing: the checklist just won't tick */
    }
    onStart?.();
    startPractice(who);
    tour.start(who);
    nav(TOUR_START[who]);
  };
  if (plain)
    return (
      <button type="button" className={className} onClick={go}>
        <Icon name="flag" /> {label}
      </button>
    );
  return (
    <button type="button" className={className} onClick={go}>
      <Icon name="flag" />
      <span>
        <b>{label}</b>
        {sub && <small>{sub}</small>}
      </span>
      <Icon name="chevron" size={20} />
    </button>
  );
}
