import { describe, it, expect } from 'vitest';
import {
  charToCode,
  codeToChar,
  encodeFixedText,
  decodeFixedText,
  TEXT_SLOT_COUNT,
  PAD_CODE,
} from '../../src/protocol/alphabet';

describe('charToCode/codeToChar', () => {
  it('round-trips every supported character', () => {
    for (let code = 0; code < 44; code++) {
      const ch = codeToChar(code);
      expect(charToCode(ch)).toBe(code);
    }
  });

  it('is case-insensitive on encode', () => {
    expect(charToCode('a')).toBe(charToCode('A'));
  });

  it('maps unsupported characters to the fallback code', () => {
    expect(codeToChar(charToCode('@'))).toBe('?');
  });
});

describe('encodeFixedText/decodeFixedText', () => {
  it('always produces exactly `slots` codes', () => {
    expect(encodeFixedText('HI')).toHaveLength(TEXT_SLOT_COUNT);
    expect(encodeFixedText('A FULL FIFTEEN!')).toHaveLength(TEXT_SLOT_COUNT);
  });

  it('round-trips a short message with no corruption', () => {
    const codes = encodeFixedText('NEED HELP');
    expect(decodeFixedText(codes)).toEqual({ text: 'NEED HELP', errorCount: 0 });
  });

  it('truncates text longer than the slot count', () => {
    const codes = encodeFixedText('THIS IS DEFINITELY TOO LONG', TEXT_SLOT_COUNT);
    const { text } = decodeFixedText(codes);
    expect(text.length).toBe(TEXT_SLOT_COUNT);
  });

  it('marks a parity-corrupted slot as an error without breaking later slots', () => {
    const codes = encodeFixedText('HI');
    codes[0] ^= 0x01; // flip the parity bit of the first slot only
    const { text, errorCount } = decodeFixedText(codes);
    expect(errorCount).toBe(1);
    expect(text[0]).toBe('_');
    expect(text[1]).toBe('I');
  });

  it('exposes PAD_CODE as a value outside the printable alphabet', () => {
    expect(PAD_CODE).toBe(63);
    expect(() => codeToChar(PAD_CODE)).not.toThrow();
  });
});
