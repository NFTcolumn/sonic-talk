import { describe, it, expect } from 'vitest';
import { DEFAULT_PRESETS, remainingChars } from '../../src/ui/presets';

describe('DEFAULT_PRESETS', () => {
  it('has unique message types within the preset range (0-13)', () => {
    const types = DEFAULT_PRESETS.map((p) => p.messageType);
    expect(new Set(types).size).toBe(types.length);
    for (const t of types) {
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(13);
    }
  });
});

describe('remainingChars', () => {
  it('counts characters left before the limit', () => {
    expect(remainingChars('HELLO', 15)).toBe(10);
  });

  it('returns a negative number when over the limit', () => {
    expect(remainingChars('THIS IS WAY TOO LONG', 15)).toBe(-5);
  });
});
