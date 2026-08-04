import { describe, it, expect } from 'vitest';
import { DedupCache } from '../../src/protocol/dedup';

describe('DedupCache', () => {
  it('reports unseen pairs as not seen', () => {
    const cache = new DedupCache();
    expect(cache.hasSeen(1, 1)).toBe(false);
  });

  it('reports a marked pair as seen', () => {
    const cache = new DedupCache();
    cache.markSeen(1, 1);
    expect(cache.hasSeen(1, 1)).toBe(true);
  });

  it('treats different sender/nonce combinations independently', () => {
    const cache = new DedupCache();
    cache.markSeen(1, 1);
    expect(cache.hasSeen(1, 2)).toBe(false);
    expect(cache.hasSeen(2, 1)).toBe(false);
  });

  it('expires entries after the configured TTL', () => {
    let currentTime = 0;
    const cache = new DedupCache(1000, () => currentTime);
    cache.markSeen(1, 1);
    expect(cache.hasSeen(1, 1)).toBe(true);
    currentTime = 1001;
    expect(cache.hasSeen(1, 1)).toBe(false);
  });
});
