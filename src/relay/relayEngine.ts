import { buildPacket, parsePacket, type Packet } from '../protocol/packet';
import { DedupCache } from '../protocol/dedup';

export interface RelayEngineOptions {
  homeChannelCode: number;
  jitterMinMs: number;
  jitterMaxMs: number;
  dedupCache?: DedupCache;
  randomFn?: () => number;
  scheduleFn?: (fn: () => void, delayMs: number) => void;
  isChannelBusy?: () => boolean;
  onDisplay: (packet: Packet) => void;
  onTransmit: (bytes: Uint8Array) => void;
}

export class MeshRelayEngine {
  private dedup: DedupCache;
  private randomFn: () => number;
  private scheduleFn: (fn: () => void, delayMs: number) => void;
  private isChannelBusy: () => boolean;

  constructor(private options: RelayEngineOptions) {
    this.dedup = options.dedupCache ?? new DedupCache();
    this.randomFn = options.randomFn ?? Math.random;
    this.scheduleFn = options.scheduleFn ?? ((fn, delayMs) => setTimeout(fn, delayMs));
    this.isChannelBusy = options.isChannelBusy ?? (() => false);
  }

  handleDecodedBytes(bytes: Uint8Array): void {
    const packet = parsePacket(bytes);
    if (!packet) return;

    if (this.dedup.hasSeen(packet.senderId, packet.nonce)) return;
    this.dedup.markSeen(packet.senderId, packet.nonce);

    if (packet.channelCode === this.options.homeChannelCode) {
      this.options.onDisplay(packet);
    }

    if (packet.ttl > 0) {
      this.scheduleRelay(packet);
    }
  }

  private scheduleRelay(packet: Packet): void {
    const { jitterMinMs, jitterMaxMs } = this.options;
    const jitter = jitterMinMs + this.randomFn() * (jitterMaxMs - jitterMinMs);
    this.scheduleFn(() => {
      if (this.isChannelBusy()) return;
      const relayPacket: Packet = { ...packet, ttl: packet.ttl - 1 };
      this.options.onTransmit(buildPacket(relayPacket));
    }, jitter);
  }

  send(packet: Omit<Packet, 'channelCode' | 'nonce'> & { nonce?: number }): void {
    const nonce = packet.nonce ?? Math.floor(this.randomFn() * 65536);
    const fullPacket: Packet = { ...packet, channelCode: this.options.homeChannelCode, nonce };
    this.dedup.markSeen(fullPacket.senderId, fullPacket.nonce);
    this.options.onTransmit(buildPacket(fullPacket));
  }
}
