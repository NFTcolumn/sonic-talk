import { describe, it, expect } from 'vitest';
import { decodeSamplesToBytes } from '../../src/audio/decoder';
import { encodePacketToSamples } from '../../src/audio/encoder';
import { buildPacket, parsePacket, CUSTOM_TEXT_TYPE, type Packet } from '../../src/protocol/packet';

describe('decodeSamplesToBytes', () => {
  it('round-trips a preset (header-only) packet with no offset', () => {
    const packet: Packet = { channelCode: 42718, senderId: 100, messageType: 2, nonce: 7, ttl: 6 };
    const bytes = buildPacket(packet);
    const samples = encodePacketToSamples(bytes);
    const decoded = decodeSamplesToBytes(samples);
    expect(decoded).not.toBeNull();
    expect(parsePacket(decoded!)).toEqual(packet);
  });

  it('round-trips a custom text packet', () => {
    const packet: Packet = {
      channelCode: 1,
      senderId: 2,
      messageType: CUSTOM_TEXT_TYPE,
      nonce: 3,
      ttl: 4,
      text: 'MEET AT CAMP',
    };
    const bytes = buildPacket(packet);
    const decoded = decodeSamplesToBytes(encodePacketToSamples(bytes));
    expect(parsePacket(decoded!)?.text).toBe('MEET AT CAMP');
  });

  it('finds the preamble even with leading silence', () => {
    const packet: Packet = { channelCode: 5, senderId: 5, messageType: 0, nonce: 5, ttl: 5 };
    const samples = encodePacketToSamples(buildPacket(packet));
    const withSilence = new Float32Array(4800 + samples.length); // 100ms silence prefix
    withSilence.set(samples, 4800);
    const decoded = decodeSamplesToBytes(withSilence);
    expect(parsePacket(decoded!)).toEqual(packet);
  });

  it('returns null for a buffer with no preamble', () => {
    const silence = new Float32Array(48000); // 1 second of silence
    expect(decodeSamplesToBytes(silence)).toBeNull();
  });

  it('returns null for a buffer that cuts off mid-packet', () => {
    const packet: Packet = { channelCode: 1, senderId: 1, messageType: CUSTOM_TEXT_TYPE, nonce: 1, ttl: 1, text: 'HI' };
    const samples = encodePacketToSamples(buildPacket(packet));
    const truncated = samples.slice(0, Math.floor(samples.length / 2));
    expect(decodeSamplesToBytes(truncated)).toBeNull();
  });
});
