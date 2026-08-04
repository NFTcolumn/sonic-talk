export class BitWriter {
  private bits: number[] = [];

  writeBits(value: number, width: number): void {
    for (let i = width - 1; i >= 0; i--) {
      this.bits.push((value >>> i) & 1);
    }
  }

  toBytes(): Uint8Array {
    const byteLength = Math.ceil(this.bits.length / 8);
    const bytes = new Uint8Array(byteLength);
    for (let i = 0; i < this.bits.length; i++) {
      if (this.bits[i]) {
        const byteIndex = Math.floor(i / 8);
        const bitIndex = 7 - (i % 8);
        bytes[byteIndex] |= 1 << bitIndex;
      }
    }
    return bytes;
  }

  get bitLength(): number {
    return this.bits.length;
  }
}

export class BitReader {
  private pos = 0;
  private bitLength: number;

  constructor(private bytes: Uint8Array, bitLength?: number) {
    this.bitLength = bitLength ?? bytes.length * 8;
  }

  readBits(width: number): number {
    if (this.pos + width > this.bitLength) {
      throw new RangeError('BitReader: read past end of buffer');
    }
    let value = 0;
    for (let i = 0; i < width; i++) {
      const byteIndex = Math.floor(this.pos / 8);
      const bitIndex = 7 - (this.pos % 8);
      const bit = (this.bytes[byteIndex] >> bitIndex) & 1;
      value = (value << 1) | bit;
      this.pos++;
    }
    return value >>> 0;
  }

  get remainingBits(): number {
    return this.bitLength - this.pos;
  }
}
