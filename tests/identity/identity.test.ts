import { describe, it, expect, beforeEach } from 'vitest';
import {
  getOrCreateSenderId,
  getNickname,
  setNickname,
  getChannelCode,
  setChannelCode,
  generateChannelCode,
  learnNickname,
  lookupNickname,
} from '../../src/identity/identity';

class FakeStorage implements Storage {
  private store = new Map<string, string>();
  get length() { return this.store.size; }
  clear(): void { this.store.clear(); }
  getItem(key: string): string | null { return this.store.has(key) ? this.store.get(key)! : null; }
  key(index: number): string | null { return Array.from(this.store.keys())[index] ?? null; }
  removeItem(key: string): void { this.store.delete(key); }
  setItem(key: string, value: string): void { this.store.set(key, value); }
}

describe('identity', () => {
  let storage: FakeStorage;
  beforeEach(() => { storage = new FakeStorage(); });

  it('creates a senderId once and reuses it on subsequent calls', () => {
    const id1 = getOrCreateSenderId(storage);
    const id2 = getOrCreateSenderId(storage);
    expect(id1).toBe(id2);
    expect(id1).toBeGreaterThanOrEqual(0);
    expect(id1).toBeLessThan(65536);
  });

  it('round-trips a nickname, truncated to 15 characters', () => {
    setNickname('A Very Long Nickname Indeed', storage);
    expect(getNickname(storage)).toBe('A Very Long Nic'.slice(0, 15));
  });

  it('returns null for an unset nickname', () => {
    expect(getNickname(storage)).toBeNull();
  });

  it('round-trips a channel code', () => {
    setChannelCode(42718, storage);
    expect(getChannelCode(storage)).toBe(42718);
  });

  it('generates a channel code in the 0-99999 range', () => {
    const code = generateChannelCode(() => 0.999999);
    expect(code).toBeGreaterThanOrEqual(0);
    expect(code).toBeLessThanOrEqual(99999);
  });

  it('learns and looks up a nickname by senderId', () => {
    learnNickname(123, 'SAM', storage);
    expect(lookupNickname(123, storage)).toBe('SAM');
  });

  it('falls back to a formatted id for an unknown senderId', () => {
    expect(lookupNickname(999, storage)).toBe('#999');
  });
});
