import { describe, it, expect } from 'vitest';
import { encodePacketToSamples } from '../../src/audio/encoder';
import {
  SAMPLE_RATE,
  SYMBOL_DURATION_S,
  BITS_PER_SYMBOL,
  PREAMBLE_REPEATS,
  PREAMBLE_TONE_DURATION_S,
} from '../../src/audio/tones';

describe('encodePacketToSamples', () => {
  it('produces samples within the valid audio range', () => {
    const samples = encodePacketToSamples(new Uint8Array([0x12, 0x34]));
    for (const s of samples) {
      expect(s).toBeGreaterThanOrEqual(-1);
      expect(s).toBeLessThanOrEqual(1);
    }
  });

  it('produces the expected total sample count for a given byte length', () => {
    const bytes = new Uint8Array(8); // 64 bits -> ceil(64/3) = 22 symbols
    const samples = encodePacketToSamples(bytes);
    const preambleSamples = Math.round(PREAMBLE_TONE_DURATION_S * SAMPLE_RATE) * PREAMBLE_REPEATS * 2;
    const symbolCount = Math.ceil((bytes.length * 8) / BITS_PER_SYMBOL);
    const dataSamples = Math.round(SYMBOL_DURATION_S * SAMPLE_RATE) * symbolCount;
    expect(samples.length).toBe(preambleSamples + dataSamples);
  });

  it('scales sample count with byte length', () => {
    const short = encodePacketToSamples(new Uint8Array(8));
    const long = encodePacketToSamples(new Uint8Array(22));
    expect(long.length).toBeGreaterThan(short.length);
  });
});
