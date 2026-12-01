// The guided tours: a few minutes of "tap the circled button" on the portal's own screens, run
// on a practice copy (store.ts startPractice), so nothing a trainee taps reaches the real
// database. Written for someone who has never used an app like this: one thing per step, the
// exact button named, and the tour itself moves between screens where that's not the lesson.
//
// A step points at an element found by a CSS selector (and, where several match, the words on
// it). `do` says what the person does there: tap it, change it, type in it, or just look and
// tap Next. Tours/tests: tests/tour.test.ts checks every step's wording; the browser run-through
// checks every target exists on its screen.
import { useSyncExternalStore } from 'react';
import type { PracticeFor } from './store';

export type Target = { sel: string; text?: string; value?: string };
export type TourStep = {
  path?: string; // the screen this step is on; the tour goes there itself if it isn't
  target?: Target; // nothing: a card in the middle of the screen
  title: string;
  text: string;
  do?: 'tap' | 'change' | 'type' | 'look';
  chapter?: string;
};
export type TourName = PracticeFor;

const OFFICE: TourStep[] = [
  {
    path: '/portal/office',
    title: 'Practice run: the office side',
    text: 'This is a practice copy with made-up drivers and trucks. Tap what we circle in red. Nothing you do here is real.',
  },
  {
    path: '/portal/office',
    target: { sel: '.pt-stats' },
    chapter: 'Your office home',
    title: 'Your office home',
    text: 'Everything that needs you shows up on this page. A red or pink box means it needs you now.',
  },
  {
    path: '/portal/office',
    target: { sel: '.pt-alert', text: 'asking to join' },
    do: 'tap',
    chapter: 'Let a driver in',
    title: 'Someone wants to join',
    text: 'A new driver asked to use the portal. Tap the pink box that says asking to join.',
  },
  {
    path: '/portal/office/team',
    target: { sel: 'button', text: 'OK, they’re FX4' },
    do: 'tap',
    chapter: 'Let a driver in',
    title: 'Let them in',
    text: 'Check that it’s your driver and their real number. Then tap OK, they’re FX4.',
  },
  {
    path: '/portal/office',
    target: { sel: '.pt-tile', text: 'Trucks and trailers' },
    do: 'tap',
    chapter: 'Trucks and trailers',
    title: 'Your trucks and trailers',
    text: 'Back on your office home. Tap Trucks and trailers.',
  },
  {
    path: '/portal/office/units',
    target: { sel: 'button', text: 'Looks right' },
    do: 'tap',
    chapter: 'Trucks and trailers',
    title: 'A driver added a trailer',
    text: 'Drivers can add a trailer by the number painted on it. If the number and kind look right, tap Looks right.',
  },
  {
    path: '/portal/office/units',
    target: { sel: '.pt-btn', text: 'Add a unit' },
    chapter: 'Trucks and trailers',
    title: 'Adding one yourself',
    text: 'Tap Add a unit any time to add a truck or trailer. Never type a lock code. Codes always go by phone.',
  },
  {
    path: '/portal/office/units',
    target: { sel: '.pt-btn', text: 'Print stickers' },
    chapter: 'Trucks and trailers',
    title: 'QR stickers',
    text: 'Print stickers makes a sticker for every unit. Drivers scan it with their phone camera to open that unit’s page.',
  },
  {
    path: '/portal/office',
    target: { sel: '.pt-stat', text: 'Open problems' },
    do: 'tap',
    chapter: 'Problems drivers sent',
    title: 'Problems drivers sent',
    text: 'When a driver reports a problem, it’s counted here. Tap Open problems.',
  },
  {
    path: '/portal/office/maintenance',
    target: { sel: 'select', value: 'Open' },
    do: 'change',
    chapter: 'Problems drivers sent',
    title: 'Keep track of the fix',
    text: 'Each report shows the truck, who sent it, when, and any photos. Tap the Status box and pick In the shop.',
  },
  {
    path: '/portal/office',
    target: { sel: '.pt-tile', text: 'Questions for Daniel' },
    do: 'tap',
    chapter: 'Questions for Daniel',
    title: 'Questions for Daniel',
    text: 'The portal came with standard trucking answers. Daniel says yes to each one, or changes it. Tap Questions for Daniel.',
  },
  {
    path: '/portal/office/questions',
    target: { sel: 'button', text: 'Keep it' },
    do: 'tap',
    chapter: 'Questions for Daniel',
    title: 'Say yes, or change it',
    text: 'Read the answer. If it’s right for FX4, tap Keep it. If not, Change it lets you type FX4’s own words.',
  },
  {
    path: '/portal/office',
    target: { sel: '#pt-nt' },
    do: 'type',
    chapter: 'Tell every driver',
    title: 'Tell every driver something',
    text: 'At the bottom of your office home. Type a short headline, like “Safety meeting Friday”. Then tap Next.',
  },
  {
    path: '/portal/office',
    target: { sel: 'button', text: 'Post to the team' },
    do: 'tap',
    chapter: 'Tell every driver',
    title: 'Send it',
    text: 'Tap Post to the team. It shows as new on every driver’s home screen.',
  },
  {
    path: '/portal/office',
    title: 'You did it!',
    text: 'That’s the whole office side: let drivers in, check trucks, track problems, answer questions, and post news. Leave practice to go back to the real portal.',
  },
];

const DRIVER: TourStep[] = [
  {
    path: '/portal',
    title: 'Practice run: the driver side',
    text: 'This is a practice copy with a made-up driver and trucks. Tap what we circle in red. Nothing you do here is real.',
  },
  {
    path: '/portal',
    target: { sel: '.pt-safe' },
    chapter: 'Home',
    title: 'Pull over first',
    text: 'Never use the portal while you drive, even in traffic. Park, then pick up your phone.',
  },
  {
    path: '/portal',
    target: { sel: '.pt-big' },
    chapter: 'Home',
    title: 'Your big buttons',
    text: 'These are for the road. The red ones are for when something goes wrong: a crash or a breakdown.',
  },
  {
    path: '/portal',
    target: { sel: '.pt-bigbtn', text: 'My truck or trailer' },
    do: 'tap',
    chapter: 'Your truck and trailer',
    title: 'Find your trailer',
    text: 'Tap My truck or trailer.',
  },
  {
    path: '/portal/units',
    target: { sel: '.pt-units a' },
    do: 'tap',
    chapter: 'Your truck and trailer',
    title: 'Pick it from the list',
    text: 'At the yard you’ll scan the sticker on it with your camera. For practice, tap the first one.',
  },
  {
    target: { sel: '.pt-lock' },
    chapter: 'Your truck and trailer',
    title: 'The lock',
    text: 'This tells you how to get the code or key. The code itself always comes from David by phone, never from the portal.',
  },
  {
    target: { sel: 'a', text: 'Report a problem with' },
    do: 'tap',
    chapter: 'Report a problem',
    title: 'Something wrong with it?',
    text: 'A light out, a flat, damage? Tap Report a problem.',
  },
  {
    path: '/portal/report',
    target: { sel: '.pt-chips label', text: 'Defect' },
    do: 'tap',
    chapter: 'Report a problem',
    title: 'What happened?',
    text: 'Tap the one that fits. For practice, tap Defect.',
  },
  {
    path: '/portal/report',
    target: { sel: '#pt-text' },
    do: 'type',
    chapter: 'Report a problem',
    title: 'Say what’s wrong',
    text: 'A few words is plenty, like “Left marker light out”. Type it, then tap Next.',
  },
  {
    path: '/portal/report',
    target: { sel: '.pt-addphotos' },
    chapter: 'Report a problem',
    title: 'Add a photo',
    text: 'On the road, tap Add photos to take a picture. The office sees it right away. For practice, skip it and tap Next.',
  },
  {
    path: '/portal/report',
    target: { sel: 'form.pt-form button[type=submit]' },
    do: 'tap',
    chapter: 'Report a problem',
    title: 'Send it',
    text: 'Tap Send. Daniel and David see it on their side right away. Urgent? Call David too.',
  },
  {
    target: { sel: '.pt-tabs a', text: 'Rules' },
    do: 'tap',
    chapter: 'Sign the rules',
    title: 'The rules',
    text: 'At the bottom of the screen. Tap Rules.',
  },
  {
    path: '/portal/rules',
    target: { sel: 'button', text: 'I’ve read this and I agree' },
    do: 'tap',
    chapter: 'Sign the rules',
    title: 'Read it, then sign',
    text: 'Read each rule. When you’re done, tap I’ve read this and I agree.',
  },
  {
    target: { sel: '.pt-tabs a', text: 'Team' },
    do: 'tap',
    chapter: 'The team',
    title: 'Call the team',
    text: 'Tap Team.',
  },
  {
    path: '/portal/team',
    target: { sel: '.pt-card', text: 'Office' },
    chapter: 'The team',
    title: 'Who to call',
    text: 'Tap a number to call the office or anyone who shares theirs. Announcements from the office are here too.',
  },
  {
    path: '/portal',
    title: 'You did it!',
    text: 'That’s it: find your trailer, report a problem, sign the rules, call the team. Leave practice to go back to the real portal.',
  },
];

export const TOURS: Record<TourName, TourStep[]> = { office: OFFICE, driver: DRIVER };
export const TOUR_START: Record<TourName, string> = { office: '/portal/office', driver: '/portal' };

/* ---------- Where the tour is: kept for this tab, so a reload carries on ---------- */

const KEY = 'fx4-portal-tour-v1';
type At = { name: TourName; i: number } | null;
function load(): At {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
let at: At = typeof window === 'undefined' ? null : load();
const listeners = new Set<() => void>();
function put(next: At) {
  at = next;
  try {
    if (next) window.sessionStorage.setItem(KEY, JSON.stringify(next));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    /* memory only */
  }
  listeners.forEach((l) => l());
}
export const useTour = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => at,
    () => null,
  );
export const tour = {
  start: (name: TourName) => put({ name, i: 0 }),
  go: (i: number) => at && put({ name: at.name, i: Math.max(0, Math.min(i, TOURS[at.name].length - 1)) }),
  next: () => at && tour.go(at.i + 1),
  back: () => at && tour.go(at.i - 1),
  stop: () => put(null),
};

// The element a step points at, if it's on the screen.
export function findTarget(t: Target): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>(t.sel)].filter((el) => !el.closest('.tour') && el.getClientRects().length > 0);
  const hit = all.find((el) => (!t.text || (el.textContent ?? '').includes(t.text)) && (!t.value || (el as HTMLSelectElement).value === t.value));
  return hit ?? null;
}
