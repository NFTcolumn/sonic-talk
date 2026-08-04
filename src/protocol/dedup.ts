export class DedupCache {
  private seen = new Map<string, number>();

  constructor(
    private ttlMs: number = 5 * 60 * 1000,
    private now: () => number = Date.now
  ) {}

  private key(senderId: number, nonce: number): string {
    return `${senderId}:${nonce}`;
  }

  hasSeen(senderId: number, nonce: number): boolean {
    this.evictExpired();
    return this.seen.has(this.key(senderId, nonce));
  }

  markSeen(senderId: number, nonce: number): void {
    this.seen.set(this.key(senderId, nonce), this.now() + this.ttlMs);
  }

  private evictExpired(): void {
    const nowMs = this.now();
    for (const [key, expiry] of this.seen) {
      if (expiry <= nowMs) this.seen.delete(key);
    }
  }
}
