import { describe, expect, it } from 'vitest';
import { cardPose, cardTiming } from './cardMotion';

describe('card motion', () => {
  it('lands without a bounce and stays still at rest', () => {
    const { distance, duration } = cardTiming('enter');
    const start = cardPose(0, 0, distance);
    expect(start.translateY).toBe(-42);
    expect(start.scale).toBe(0.985);
    expect(1 + cardPose(300 / duration, 0, distance).translateY / distance).toBeCloseTo(0.924, 3);
    let previous = start;
    for (let frame = 1; frame <= 65; frame++) {
      const current = cardPose(frame / 65, 0, distance);
      expect(current.translateY).toBeGreaterThanOrEqual(previous.translateY);
      expect(current.scale).toBeGreaterThanOrEqual(previous.scale);
      expect(current.shadow).toBeGreaterThanOrEqual(previous.shadow);
      previous = current;
    }
    expect(previous).toEqual({ translateY: 0, scale: 1, shadow: 1 });
  });
  it('compresses the whole card and softens its shadow on press', () => {
    const pressed = cardPose(1, 1, 42);
    expect(pressed).toMatchObject({ scale: 0.985, translateY: 2 });
    expect(pressed.shadow).toBeLessThan(1);
  });
  it('reserves the sample handoff for first issuance and keeps switches short', () => {
    expect(cardTiming('first').delay).toBeGreaterThan(0);
    expect(cardTiming('issued').delay).toBe(0);
    expect(cardTiming('select').distance).toBeLessThan(cardTiming('enter').distance);
  });
});
