import { describe, it, expect } from 'vitest';
import { crc8 } from '../../src/protocol/crc8';

describe('crc8', () => {
  it('is deterministic for the same input', () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    expect(crc8(bytes)).toBe(crc8(bytes));
  });

  it('detects a single flipped bit', () => {
    const original = new Uint8Array([0x12, 0x34, 0x56, 0x78]);
    const originalCrc = crc8(original);
    const flipped = new Uint8Array(original);
    flipped[2] ^= 0x01;
    expect(crc8(flipped)).not.toBe(originalCrc);
  });

  it('returns all zero bytes as checksum 0', () => {
    expect(crc8(new Uint8Array([0x00]))).toBe(0x00);
  });

  it('returns a value in the 0-255 range', () => {
    const crc = crc8(new Uint8Array([0xff, 0xff, 0xff, 0x12, 0x00]));
    expect(crc).toBeGreaterThanOrEqual(0);
    expect(crc).toBeLessThanOrEqual(255);
  });
});
