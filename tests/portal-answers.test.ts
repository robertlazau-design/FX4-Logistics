// Every spot only FX4 can answer has its own key, so Daniel's answer lands in the right place.
import { describe, expect, it } from 'vitest';
import { allAsks, askCounts } from '../src/portal/answers';

describe('questions for Daniel', () => {
  it('gives every question its own key', () => {
    const keys = allAsks().map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k).toMatch(/^[a-z0-9][a-z0-9._-]{0,99}$/);
  });
  it('holds back the pay, payback and crash-scene answers from drivers', () => {
    const held = allAsks().filter((a) => a.hold).map((a) => a.key);
    expect(held).toEqual(expect.arrayContaining(['start.pay', 'guide.accident', 'guide.receipts.send-it-in']));
    for (const a of allAsks().filter((x) => x.hold)) expect(a.std).toBeTruthy();
  });
  it('counts what’s left', () => {
    const before = askCounts({});
    const after = askCounts({ 'start.pay': { mode: 'keep', at: 1, by: 'office:x' } });
    expect(after.confirm).toBe(before.confirm - 1);
    expect(after.answered).toBe(1);
  });
});
