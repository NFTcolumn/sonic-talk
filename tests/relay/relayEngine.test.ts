import { describe, it, expect, vi } from 'vitest';
import { MeshRelayEngine } from '../../src/relay/relayEngine';
import { buildPacket, parsePacket, type Packet } from '../../src/protocol/packet';

function makeEngine(overrides: Partial<Parameters<typeof MeshRelayEngine.prototype.constructor>[0]> = {}) {
  const onDisplay = vi.fn();
  const onTransmit = vi.fn();
  const scheduled: Array<{ fn: () => void; delayMs: number }> = [];
  const engine = new MeshRelayEngine({
    homeChannelCode: 42718,
    jitterMinMs: 300,
    jitterMaxMs: 3000,
    randomFn: () => 0.5,
    scheduleFn: (fn, delayMs) => scheduled.push({ fn, delayMs }),
    isChannelBusy: () => false,
    onDisplay,
    onTransmit,
    ...overrides,
  });
  return { engine, onDisplay, onTransmit, scheduled };
}

describe('MeshRelayEngine.handleDecodedBytes', () => {
  it('displays and schedules a relay for a new, matching-channel packet with ttl > 0', () => {
    const { engine, onDisplay, onTransmit, scheduled } = makeEngine();
    const packet: Packet = { channelCode: 42718, senderId: 1, messageType: 0, nonce: 1, ttl: 3 };
    engine.handleDecodedBytes(buildPacket(packet));

    expect(onDisplay).toHaveBeenCalledWith(packet);
    expect(scheduled).toHaveLength(1);

    scheduled[0].fn();
    expect(onTransmit).toHaveBeenCalledTimes(1);
    const relayed = parsePacket(onTransmit.mock.calls[0][0]);
    expect(relayed?.ttl).toBe(2);
    expect(relayed?.senderId).toBe(1);
  });

  it('relays packets from other channels without displaying them', () => {
    const { engine, onDisplay, onTransmit, scheduled } = makeEngine();
    const packet: Packet = { channelCode: 1, senderId: 1, messageType: 0, nonce: 1, ttl: 3 };
    engine.handleDecodedBytes(buildPacket(packet));

    expect(onDisplay).not.toHaveBeenCalled();
    scheduled[0].fn();
    expect(onTransmit).toHaveBeenCalledTimes(1);
  });

  it('does not relay when ttl is 0', () => {
    const { engine, onDisplay, scheduled } = makeEngine();
    const packet: Packet = { channelCode: 42718, senderId: 1, messageType: 0, nonce: 1, ttl: 0 };
    engine.handleDecodedBytes(buildPacket(packet));

    expect(onDisplay).toHaveBeenCalledWith(packet);
    expect(scheduled).toHaveLength(0);
  });

  it('ignores a duplicate (senderId, nonce) pair', () => {
    const { engine, onDisplay, scheduled } = makeEngine();
    const packet: Packet = { channelCode: 42718, senderId: 1, messageType: 0, nonce: 1, ttl: 3 };
    engine.handleDecodedBytes(buildPacket(packet));
    engine.handleDecodedBytes(buildPacket(packet));

    expect(onDisplay).toHaveBeenCalledTimes(1);
    expect(scheduled).toHaveLength(1);
  });

  it('skips the relay transmission if the channel is busy when the timer fires', () => {
    const { engine, onTransmit, scheduled } = makeEngine({ isChannelBusy: () => true });
    const packet: Packet = { channelCode: 42718, senderId: 1, messageType: 0, nonce: 1, ttl: 3 };
    engine.handleDecodedBytes(buildPacket(packet));
    scheduled[0].fn();

    expect(onTransmit).not.toHaveBeenCalled();
  });

  it('drops a packet with an invalid checksum without calling onDisplay or scheduling', () => {
    const { engine, onDisplay, scheduled } = makeEngine();
    const packet: Packet = { channelCode: 42718, senderId: 1, messageType: 0, nonce: 1, ttl: 3 };
    const bytes = buildPacket(packet);
    bytes[bytes.length - 1] ^= 0xff;
    engine.handleDecodedBytes(bytes);

    expect(onDisplay).not.toHaveBeenCalled();
    expect(scheduled).toHaveLength(0);
  });
});

describe('MeshRelayEngine.send', () => {
  it('transmits immediately on the home channel', () => {
    const { engine, onTransmit } = makeEngine();
    engine.send({ senderId: 9, messageType: 0, ttl: 6 });

    expect(onTransmit).toHaveBeenCalledTimes(1);
    const sent = parsePacket(onTransmit.mock.calls[0][0]);
    expect(sent?.channelCode).toBe(42718);
    expect(sent?.senderId).toBe(9);
  });
});
