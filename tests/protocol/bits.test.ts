import { describe, it, expect } from 'vitest';
import { BitWriter, BitReader } from '../../src/protocol/bits';

describe('BitWriter/BitReader', () => {
  it('round-trips a single value', () => {
    const writer = new BitWriter();
    writer.writeBits(5, 3); // 101
    const bytes = writer.toBytes();
    const reader = new BitReader(bytes, writer.bitLength);
    expect(reader.readBits(3)).toBe(5);
  });

  it('round-trips multiple mixed-width values in sequence', () => {
    const writer = new BitWriter();
    writer.writeBits(99999, 17);
    writer.writeBits(65535, 16);
    writer.writeBits(9, 4);
    writer.writeBits(0, 16);
    writer.writeBits(7, 3);
    const bytes = writer.toBytes();
    const reader = new BitReader(bytes, writer.bitLength);
    expect(reader.readBits(17)).toBe(99999);
    expect(reader.readBits(16)).toBe(65535);
    expect(reader.readBits(4)).toBe(9);
    expect(reader.readBits(16)).toBe(0);
    expect(reader.readBits(3)).toBe(7);
  });

  it('pads to a whole number of bytes', () => {
    const writer = new BitWriter();
    writer.writeBits(1, 1);
    expect(writer.toBytes().length).toBe(1);
  });

  it('throws when reading past the declared bit length', () => {
    const writer = new BitWriter();
    writer.writeBits(1, 3);
    const reader = new BitReader(writer.toBytes(), writer.bitLength);
    reader.readBits(3);
    expect(() => reader.readBits(1)).toThrow(RangeError);
  });
});
