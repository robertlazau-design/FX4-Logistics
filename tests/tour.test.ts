// The guided tours are written for someone who has never used an app like this, so their wording
// is held to that here. (The browser run-through checks every step's button is on its screen.)
import { describe, expect, it } from 'vitest';
import { TOURS, TOUR_START } from '../src/portal/tours';

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

describe('guided tours', () => {
  for (const [name, steps] of Object.entries(TOURS)) {
    describe(name, () => {
      it('starts where its button sends people, and ends with a way out', () => {
        expect(steps[0].path).toBe(TOUR_START[name as keyof typeof TOURS]);
        expect(steps[0].target).toBeUndefined();
        expect(steps.at(-1)!.target).toBeUndefined();
        expect(steps.at(-1)!.text).toMatch(/Leave practice/);
      });
      it('says it is practice and nothing is real before anything else', () => {
        expect(steps[0].text).toMatch(/practice/i);
        expect(steps[0].text).toMatch(/Nothing you do here is real/);
      });
      it('keeps every step short: a few words of title, sentences under 25 words', () => {
        for (const s of steps) {
          expect(words(s.title)).toBeLessThanOrEqual(6);
          for (const sentence of s.text.split(/(?<=[.!?”])\s+/)) expect(words(sentence)).toBeLessThan(25);
        }
      });
      it('names the exact button whenever it asks for a tap', () => {
        for (const s of steps.filter((x) => x.do === 'tap' && x.target?.text)) expect(s.text).toContain(s.target!.text!.replace(/ with$/, ''));
      });
      it('never asks for a code or anything about pay', () => {
        for (const s of steps) expect(`${s.title} ${s.text}`).not.toMatch(/payday|paycheck|pay rate|direct deposit|\b\d{4,}\b/i);
      });
    });
  }
});
