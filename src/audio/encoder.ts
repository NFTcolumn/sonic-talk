import {
  SAMPLE_RATE,
  SYMBOL_DURATION_S,
  BITS_PER_SYMBOL,
  SYMBOL_FREQUENCIES,
  PREAMBLE_FREQUENCIES,
  PREAMBLE_REPEATS,
  PREAMBLE_TONE_DURATION_S,
} from './tones';

function generateTone(frequency: number, durationS: number): Float32Array {
  const sampleCount = Math.round(durationS * SAMPLE_RATE);
  const samples = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = Math.sin((2 * Math.PI * frequency * i) / SAMPLE_RATE);
  }
  return samples;
}

function bytesToSymbols(bytes: Uint8Array): number[] {
  const totalBits = bytes.length * 8;
  const symbols: number[] = [];
  let bitPos = 0;
  while (bitPos < totalBits) {
    let symbol = 0;
    for (let i = 0; i < BITS_PER_SYMBOL; i++) {
      let bit = 0;
      if (bitPos < totalBits) {
        const byteIndex = Math.floor(bitPos / 8);
        const bitIndex = 7 - (bitPos % 8);
        bit = (bytes[byteIndex] >> bitIndex) & 1;
      }
      symbol = (symbol << 1) | bit;
      bitPos++;
    }
    symbols.push(symbol);
  }
  return symbols;
}

export function encodePacketToSamples(bytes: Uint8Array): Float32Array<ArrayBuffer> {
  const parts: Float32Array[] = [];

  for (let r = 0; r < PREAMBLE_REPEATS; r++) {
    for (const freq of PREAMBLE_FREQUENCIES) {
      parts.push(generateTone(freq, PREAMBLE_TONE_DURATION_S));
    }
  }

  for (const symbol of bytesToSymbols(bytes)) {
    parts.push(generateTone(SYMBOL_FREQUENCIES[symbol], SYMBOL_DURATION_S));
  }

  const totalLength = parts.reduce((sum, p) => sum + p.length, 0);
  const result = new Float32Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

export function samplesToAudioBuffer(samples: Float32Array<ArrayBuffer>, audioContext: BaseAudioContext): AudioBuffer {
  const buffer = audioContext.createBuffer(1, samples.length, SAMPLE_RATE);
  buffer.copyToChannel(samples, 0);
  return buffer;
}
