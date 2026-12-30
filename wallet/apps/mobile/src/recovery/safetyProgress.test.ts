import { describe, expect, it } from 'vitest';
import { emptySafety, encodeSafety, readSafety } from './safetyProgress';

describe('device checklist', () => {
  it('restores all three groups, strips unrelated data and deletes an empty list', () => {
    const data = emptySafety();
    expect(encodeSafety(data)).toBeNull();
    data.phone[1] = true;
    data.signIns.push([2, 1, 0]);
    data.cards[0] = [1, 2];
    const raw = encodeSafety(Object.assign({ label: 'private' }, data));
    expect(raw).not.toContain('private');
    expect(readSafety(raw)).toEqual(data);
    expect(readSafety(null)).toEqual(emptySafety());
  });
  it('does not silently treat corrupt or oversized rows as completed work', () => {
    for (const patch of [{ cards: [[1, 3]] }, { phone: [true] }, { signIns: Array(21).fill([1, 1, 1]) }]) {
      expect(() => readSafety(JSON.stringify({ ...emptySafety(), ...patch }))).toThrow();
    }
  });
});
