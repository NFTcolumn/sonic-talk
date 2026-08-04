import {
  SAMPLE_RATE,
  SYMBOL_DURATION_S,
  BITS_PER_SYMBOL,
  SYMBOL_FREQUENCIES,
  PREAMBLE_FREQUENCIES,
  PREAMBLE_REPEATS,
  PREAMBLE_TONE_DURATION_S,
} from './tones';
import { BitReader } from '../protocol/bits';
import { packetByteLength } from '../protocol/packet';

const PREAMBLE_WINDOW = Math.round(PREAMBLE_TONE_DURATION_S * SAMPLE_RATE);
const SYMBOL_WINDOW = Math.round(SYMBOL_DURATION_S * SAMPLE_RATE);
const SEARCH_STRIDE = Math.max(1, Math.round(PREAMBLE_WINDOW / 4));

function goertzelPower(samples: Float32Array, start: number, length: number, targetFreq: number): number {
  const k = Math.round((length * targetFreq) / SAMPLE_RATE);
  const omega = (2 * Math.PI * k) / length;
  const coeff = 2 * Math.cos(omega);
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < length; i++) {
    s0 = samples[start + i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return s1 * s1 + s2 * s2 - coeff * s1 * s2;
}

function dominantFrequencyIndex(
  samples: Float32Array,
  start: number,
  length: number,
  candidateFreqs: readonly number[]
): number {
  let bestIndex = -1;
  let bestPower = -Infinity;
  for (let i = 0; i < candidateFreqs.length; i++) {
    const power = goertzelPower(samples, start, length, candidateFreqs[i]);
    if (power > bestPower) {
      bestPower = power;
      bestIndex = i;
    }
  }
  return bestIndex;
}

function findPreambleEnd(samples: Float32Array): number | null {
  const expectedPattern: number[] = [];
  for (let r = 0; r < PREAMBLE_REPEATS; r++) expectedPattern.push(0, 1);
  const patternSamples = expectedPattern.length * PREAMBLE_WINDOW;

  for (let candidate = 0; candidate + patternSamples <= samples.length; candidate += SEARCH_STRIDE) {
    let matches = true;
    for (let i = 0; i < expectedPattern.length; i++) {
      const windowStart = candidate + i * PREAMBLE_WINDOW;
      const index = dominantFrequencyIndex(samples, windowStart, PREAMBLE_WINDOW, PREAMBLE_FREQUENCIES);
      if (index !== expectedPattern[i]) {
        matches = false;
        break;
      }
    }
    if (matches) return candidate + patternSamples;
  }
  return null;
}

function symbolsToBytes(symbols: number[]): Uint8Array {
  const totalBits = symbols.length * BITS_PER_SYMBOL;
  const bytes = new Uint8Array(Math.ceil(totalBits / 8));
  let bitPos = 0;
  for (const symbol of symbols) {
    for (let i = BITS_PER_SYMBOL - 1; i >= 0; i--) {
      if ((symbol >> i) & 1) {
        const byteIndex = Math.floor(bitPos / 8);
        const bitIndex = 7 - (bitPos % 8);
        bytes[byteIndex] |= 1 << bitIndex;
      }
      bitPos++;
    }
  }
  return bytes;
}

function readSymbols(samples: Float32Array, start: number, count: number): number[] | null {
  if (start + count * SYMBOL_WINDOW > samples.length) return null;
  const symbols: number[] = [];
  for (let i = 0; i < count; i++) {
    const windowStart = start + i * SYMBOL_WINDOW;
    symbols.push(dominantFrequencyIndex(samples, windowStart, SYMBOL_WINDOW, SYMBOL_FREQUENCIES));
  }
  return symbols;
}

export function decodeSamplesToBytes(samples: Float32Array): Uint8Array | null {
  const dataStart = findPreambleEnd(samples);
  if (dataStart === null) return null;

  const headerByteLength = 8;
  const headerSymbolCount = Math.ceil((headerByteLength * 8) / BITS_PER_SYMBOL);
  const headerSymbols = readSymbols(samples, dataStart, headerSymbolCount);
  if (!headerSymbols) return null;

  const headerBytes = symbolsToBytes(headerSymbols).slice(0, headerByteLength);
  const reader = new BitReader(headerBytes, headerByteLength * 8);
  reader.readBits(17); // channelCode
  reader.readBits(16); // senderId
  const messageType = reader.readBits(4);

  const totalByteLength = packetByteLength(messageType);
  if (totalByteLength === headerByteLength) return headerBytes;

  const totalSymbolCount = Math.ceil((totalByteLength * 8) / BITS_PER_SYMBOL);
  const allSymbols = readSymbols(samples, dataStart, totalSymbolCount);
  if (!allSymbols) return null;

  return symbolsToBytes(allSymbols).slice(0, totalByteLength);
}
