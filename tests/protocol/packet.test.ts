import { describe, it, expect } from 'vitest';
import {
  buildPacket,
  parsePacket,
  packetByteLength,
  IDENTITY_ANNOUNCE_TYPE,
  CUSTOM_TEXT_TYPE,
  type Packet,
} from '../../src/protocol/packet';

describe('buildPacket/parsePacket', () => {
  it('round-trips a preset message with no text', () => {
    const packet: Packet = { channelCode: 42718, senderId: 12345, messageType: 2, nonce: 999, ttl: 6 };
    const parsed = parsePacket(buildPacket(packet));
    expect(parsed).toEqual(packet);
  });

  it('round-trips a custom text message', () => {
    const packet: Packet = {
      channelCode: 1,
      senderId: 0,
      messageType: CUSTOM_TEXT_TYPE,
      nonce: 55555,
      ttl: 7,
      text: 'NEED HELP',
    };
    const parsed = parsePacket(buildPacket(packet));
    expect(parsed?.text).toBe('NEED HELP');
    expect(parsed?.messageType).toBe(CUSTOM_TEXT_TYPE);
  });

  it('round-trips an identity announce message', () => {
    const packet: Packet = {
      channelCode: 99999,
      senderId: 65535,
      messageType: IDENTITY_ANNOUNCE_TYPE,
      nonce: 1,
      ttl: 0,
      text: 'SAM',
    };
    const parsed = parsePacket(buildPacket(packet));
    expect(parsed?.text).toBe('SAM');
  });

  it('rejects a packet with a corrupted checksum', () => {
    const packet: Packet = { channelCode: 1, senderId: 1, messageType: 0, nonce: 1, ttl: 1 };
    const bytes = buildPacket(packet);
    bytes[bytes.length - 1] ^= 0xff; // wreck the checksum byte
    expect(parsePacket(bytes)).toBeNull();
  });

  it('handles boundary field values', () => {
    const packet: Packet = { channelCode: 99999, senderId: 65535, messageType: 13, nonce: 65535, ttl: 7 };
    expect(parsePacket(buildPacket(packet))).toEqual(packet);
  });
});

describe('packetByteLength', () => {
  it('is 8 bytes for preset/other message types', () => {
    expect(packetByteLength(0)).toBe(8);
    expect(packetByteLength(13)).toBe(8);
  });

  it('is 22 bytes for text-bearing message types', () => {
    expect(packetByteLength(IDENTITY_ANNOUNCE_TYPE)).toBe(22);
    expect(packetByteLength(CUSTOM_TEXT_TYPE)).toBe(22);
  });
});
