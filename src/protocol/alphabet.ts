export const COMPACT_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,!?-':";
// 44 symbols (codes 0-43), fits in 6 bits. Code 63 is reserved as PAD.

export const PAD_CODE = 63;
export const TEXT_SLOT_COUNT = 15;

const CHAR_TO_CODE = new Map<string, number>();
COMPACT_ALPHABET.split('').forEach((ch, i) => CHAR_TO_CODE.set(ch, i));
const FALLBACK_CODE = CHAR_TO_CODE.get('?')!;

export function charToCode(ch: string): number {
  const upper = ch.toUpperCase();
  return CHAR_TO_CODE.has(upper) ? CHAR_TO_CODE.get(upper)! : FALLBACK_CODE;
}

export function codeToChar(code: number): string {
  return COMPACT_ALPHABET[code] ?? '?';
}

function parityBit(code6: number): number {
  let bits = code6;
  let parity = 0;
  while (bits) {
    parity ^= bits & 1;
    bits >>= 1;
  }
  return parity;
}

function withParity(code6: number): number {
  return (code6 << 1) | parityBit(code6);
}

export function encodeFixedText(text: string, slots: number = TEXT_SLOT_COUNT): number[] {
  const trimmed = text.slice(0, slots);
  const codes: number[] = [];
  for (const ch of trimmed) {
    codes.push(withParity(charToCode(ch)));
  }
  while (codes.length < slots) {
    codes.push(withParity(PAD_CODE));
  }
  return codes;
}

export interface DecodedText {
  text: string;
  errorCount: number;
}

export function decodeFixedText(codes7: number[]): DecodedText {
  let text = '';
  let errorCount = 0;
  for (const code7 of codes7) {
    const code6 = code7 >> 1;
    const receivedParity = code7 & 1;
    if (parityBit(code6) !== receivedParity) {
      text += '_';
      errorCount++;
      continue;
    }
    if (code6 === PAD_CODE) break;
    text += codeToChar(code6);
  }
  return { text, errorCount };
}
