// Every spot only FX4 can answer has its own key, so Daniel's answer lands in the right place.
import { describe, expect, it } from 'vitest';
import { allAsks, askCounts } from '../src/portal/answers';

describe('questions for Daniel', () => {
  it('gives every question its own key', () => {
    const keys = allAsks().map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k).toMatch(/^[a-z0-9][a-z0-9._-]{0,99}$/);
  });
  it('holds back the crash-scene answer from drivers', () => {
    const held = allAsks().filter((a) => a.hold).map((a) => a.key);
    expect(held).toEqual(['guide.accident']);
    for (const a of allAsks().filter((x) => x.hold)) expect(a.std).toBeTruthy();
  });
  it('keeps pay out of the portal (receipts stay, as documents to send in)', () => {
    for (const a of allAsks()) {
      expect(a.key).not.toMatch(/pay/);
      expect(`${a.q} ${a.std ?? ''}`).not.toMatch(/payday|paycheck|paid back|pays back|by the mile|direct deposit/i);
    }
    expect(allAsks().some((a) => a.key === 'guide.receipts.send-it-in')).toBe(true);
  });
  it('counts what’s left', () => {
    const before = askCounts({});
    const after = askCounts({ 'guide.accident': { mode: 'keep', at: 1, by: 'office:x' } });
    expect(after.confirm).toBe(before.confirm - 1);
    expect(after.answered).toBe(1);
  });
});
