# Sonic Talk MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a working PWA where nearby phones exchange preset/custom short messages entirely via near-ultrasonic sound, with mesh relay through other app users, matching `docs/superpowers/specs/2026-08-03-ultrasonic-walkie-talkie-design.md`.

**Architecture:** A layered TypeScript codebase: pure bit/protocol logic (fully unit-testable) at the bottom, an acoustic modem (FSK encode + Goertzel-based decode, round-trip unit-testable without real audio hardware) above that, a mesh relay engine wiring protocol + dedup + TTL together, and a thin live-audio runtime + vanilla-DOM UI on top (manually bench-tested, per the spec's Testing Approach, since real acoustic behavior can't be validated in a simulator).

**Tech Stack:** TypeScript, Vite, `vite-plugin-pwa`, Vitest (jsdom environment), Web Audio API. No UI framework.

## Global Constraints

- Must run identically on Android and iOS mobile browsers as an installable PWA, using only standard Web Audio APIs (`AudioContext`, `getUserMedia`) — no Bluetooth, no WiFi, no backend server, no internet dependency.
- Channel code is a 5-digit numeric code (0-99999).
- Preset message target transmit time: ~3-4 seconds.
- Custom message limit: 15 characters; target transmit time ~6-9 seconds.
- Mesh relay TTL/hop cap: initial value ~6, max representable 7 (3-bit field).
- Modulation lives in the ~18-20kHz band.
- Not encrypted — the channel code is an organizational scope, not a security boundary. Never describe it as private/secure in UI copy.
- Foreground-only: the app requires the tab open, screen on, and volume up to send or receive. UI copy must surface this, not hide it.

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `public/icon.svg`
- Create: `src/main.ts`
- Create: `.gitignore`

**Interfaces:**
- Consumes: nothing (first task).
- Produces: a working `npm run dev` / `npm run build` / `npm run test` toolchain that every later task builds on.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "sonic-talk",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "typescript": "^5.6.0",
    "vite": "^5.4.0",
    "vite-plugin-pwa": "^0.20.0",
    "vitest": "^2.1.0",
    "jsdom": "^25.0.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "strict": true,
    "types": ["vite/client"]
  },
  "include": ["src", "tests"]
}
```

- [ ] **Step 3: Create `vite.config.ts`**

```typescript
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Sonic Talk',
        short_name: 'SonicTalk',
        description: 'Offline ultrasonic mesh pager for nearby groups',
        theme_color: '#0b1220',
        background_color: '#0b1220',
        display: 'standalone',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
  },
});
```

- [ ] **Step 4: Create `index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>Sonic Talk</title>
    <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 5: Create `public/icon.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="48" fill="#0b1220"/>
  <path d="M30 40 v20 M40 30 v40 M50 20 v60 M60 30 v40 M70 40 v20" stroke="#4fd1c5" stroke-width="6" stroke-linecap="round" fill="none"/>
</svg>
```

- [ ] **Step 6: Create placeholder `src/main.ts`**

```typescript
document.querySelector<HTMLDivElement>('#app')!.innerHTML = '<h1>Sonic Talk</h1>';
```

- [ ] **Step 7: Create `.gitignore`**

```
node_modules
dist
dev-dist
```

- [ ] **Step 8: Install dependencies and verify dev server boots**

Run: `npm install && npm run build`
Expected: build completes with no errors (verifies the toolchain, not just `npm run dev` which doesn't exit).

- [ ] **Step 9: Commit**

```bash
git add package.json tsconfig.json vite.config.ts index.html public/icon.svg src/main.ts .gitignore package-lock.json
git commit -m "chore: scaffold Vite + TypeScript + PWA project"
```

---

### Task 2: Bit Packing Utilities

**Files:**
- Create: `src/protocol/bits.ts`
- Test: `tests/protocol/bits.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `class BitWriter { writeBits(value: number, width: number): void; toBytes(): Uint8Array; get bitLength(): number }`
  - `class BitReader { constructor(bytes: Uint8Array, bitLength?: number); readBits(width: number): number; get remainingBits(): number }`
  - Both use MSB-first bit ordering within each byte.

- [ ] **Step 1: Write the failing tests**

```typescript
// tests/protocol/bits.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/protocol/bits.test.ts`
Expected: FAIL — `src/protocol/bits.ts` does not exist yet.

- [ ] **Step 3: Implement `src/protocol/bits.ts`**

```typescript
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/protocol/bits.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/protocol/bits.ts tests/protocol/bits.test.ts
git commit -m "feat: add MSB-first bit packing utilities"
```

---

### Task 3: CRC-8 Checksum

**Files:**
- Create: `src/protocol/crc8.ts`
- Test: `tests/protocol/crc8.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `function crc8(bytes: Uint8Array): number` — returns 0-255, polynomial 0x07, initial value 0x00, no input/output reflection.

- [ ] **Step 1: Write the failing tests**

```typescript
// tests/protocol/crc8.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/protocol/crc8.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `src/protocol/crc8.ts`**

```typescript
const POLY = 0x07;

export function crc8(bytes: Uint8Array): number {
  let crc = 0x00;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x80 ? ((crc << 1) ^ POLY) & 0xff : (crc << 1) & 0xff;
    }
  }
  return crc;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/protocol/crc8.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/protocol/crc8.ts tests/protocol/crc8.test.ts
git commit -m "feat: add CRC-8 checksum for packet validation"
```

---

### Task 4: Compact Alphabet & Fixed-Length Text Encoding

**Files:**
- Create: `src/protocol/alphabet.ts`
- Test: `tests/protocol/alphabet.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `const TEXT_SLOT_COUNT = 15`
  - `const PAD_CODE = 63`
  - `function charToCode(ch: string): number`
  - `function codeToChar(code: number): string`
  - `function encodeFixedText(text: string, slots?: number): number[]` — always returns exactly `slots` 7-bit codes (6 data bits + 1 parity bit), padding short text with `PAD_CODE`.
  - `interface DecodedText { text: string; errorCount: number }`
  - `function decodeFixedText(codes7: number[]): DecodedText` — stops at the first valid `PAD_CODE`, marks parity failures as `_` in the output and counts them in `errorCount`.

**Design note:** Every text-bearing packet always transmits exactly 15 character slots regardless of actual message length — this keeps every packet of a given message type at a constant, predictable transmit time (see `packet.ts` in Task 5), which is what lets presets stay fast while text messages have a flat, predictable ~6-9s cost.

- [ ] **Step 1: Write the failing tests**

```typescript
// tests/protocol/alphabet.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/protocol/alphabet.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `src/protocol/alphabet.ts`**

```typescript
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/protocol/alphabet.test.ts`
Expected: PASS (8 tests)

- [ ] **Step 5: Commit**

```bash
git add src/protocol/alphabet.ts tests/protocol/alphabet.test.ts
git commit -m "feat: add compact alphabet with parity-checked fixed-length text encoding"
```

---

### Task 5: Packet Format

**Files:**
- Create: `src/protocol/packet.ts`
- Test: `tests/protocol/packet.test.ts`

**Interfaces:**
- Consumes: `BitWriter`, `BitReader` from `bits.ts`; `crc8` from `crc8.ts`; `encodeFixedText`, `decodeFixedText`, `TEXT_SLOT_COUNT` from `alphabet.ts`.
- Produces:
  - `const IDENTITY_ANNOUNCE_TYPE = 14`
  - `const CUSTOM_TEXT_TYPE = 15`
  - `interface Packet { channelCode: number; senderId: number; messageType: number; nonce: number; ttl: number; text?: string }`
  - `function buildPacket(packet: Packet): Uint8Array`
  - `function parsePacket(bytes: Uint8Array): Packet | null` — returns `null` on checksum failure or malformed input.
  - `function packetByteLength(messageType: number): number` — 8 for preset/other types, 22 for `IDENTITY_ANNOUNCE_TYPE`/`CUSTOM_TEXT_TYPE`. Used by the decoder (Task 8) to know how many symbols to expect once `messageType` is known.

**Field layout (matches the spec's packet table):** `channelCode` (17 bits) → `senderId` (16 bits) → `messageType` (4 bits) → `nonce` (16 bits) → `ttl` (3 bits) = 56 bits fixed header. If `messageType` is `IDENTITY_ANNOUNCE_TYPE` or `CUSTOM_TEXT_TYPE`, 15 fixed 7-bit text slots (105 bits) follow. The payload is then byte-padded and a CRC-8 checksum byte appended.

- [ ] **Step 1: Write the failing tests**

```typescript
// tests/protocol/packet.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/protocol/packet.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `src/protocol/packet.ts`**

```typescript
import { BitWriter, BitReader } from './bits';
import { crc8 } from './crc8';
import { encodeFixedText, decodeFixedText, TEXT_SLOT_COUNT } from './alphabet';

export const IDENTITY_ANNOUNCE_TYPE = 14;
export const CUSTOM_TEXT_TYPE = 15;

export interface Packet {
  channelCode: number;
  senderId: number;
  messageType: number;
  nonce: number;
  ttl: number;
  text?: string;
}

function hasTextField(messageType: number): boolean {
  return messageType === IDENTITY_ANNOUNCE_TYPE || messageType === CUSTOM_TEXT_TYPE;
}

export function buildPacket(packet: Packet): Uint8Array {
  const writer = new BitWriter();
  writer.writeBits(packet.channelCode, 17);
  writer.writeBits(packet.senderId, 16);
  writer.writeBits(packet.messageType, 4);
  writer.writeBits(packet.nonce, 16);
  writer.writeBits(packet.ttl, 3);

  if (hasTextField(packet.messageType)) {
    for (const code of encodeFixedText(packet.text ?? '')) {
      writer.writeBits(code, 7);
    }
  }

  const payloadBytes = writer.toBytes();
  const checksum = crc8(payloadBytes);
  const final = new Uint8Array(payloadBytes.length + 1);
  final.set(payloadBytes, 0);
  final[payloadBytes.length] = checksum;
  return final;
}

export function parsePacket(bytes: Uint8Array): Packet | null {
  if (bytes.length < 1) return null;
  const payloadBytes = bytes.slice(0, bytes.length - 1);
  const checksum = bytes[bytes.length - 1];
  if (crc8(payloadBytes) !== checksum) return null;

  try {
    const reader = new BitReader(payloadBytes);
    const channelCode = reader.readBits(17);
    const senderId = reader.readBits(16);
    const messageType = reader.readBits(4);
    const nonce = reader.readBits(16);
    const ttl = reader.readBits(3);

    let text: string | undefined;
    if (hasTextField(messageType)) {
      const codes: number[] = [];
      for (let i = 0; i < TEXT_SLOT_COUNT; i++) {
        codes.push(reader.readBits(7));
      }
      text = decodeFixedText(codes).text;
    }

    return { channelCode, senderId, messageType, nonce, ttl, text };
  } catch {
    return null;
  }
}

export function packetByteLength(messageType: number): number {
  // header-only: 56 bits -> 7 payload bytes + 1 checksum byte = 8 bytes.
  // with text: 56 + 105 = 161 bits -> 21 payload bytes + 1 checksum byte = 22 bytes.
  return hasTextField(messageType) ? 22 : 8;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/protocol/packet.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/protocol/packet.ts tests/protocol/packet.test.ts
git commit -m "feat: add packet build/parse with fixed-length framing per message type"
```

---

### Task 6: Dedup Cache

**Files:**
- Create: `src/protocol/dedup.ts`
- Test: `tests/protocol/dedup.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `class DedupCache { constructor(ttlMs?: number, now?: () => number); hasSeen(senderId: number, nonce: number): boolean; markSeen(senderId: number, nonce: number): void }`

- [ ] **Step 1: Write the failing tests**

```typescript
// tests/protocol/dedup.test.ts
import { describe, it, expect } from 'vitest';
import { DedupCache } from '../../src/protocol/dedup';

describe('DedupCache', () => {
  it('reports unseen pairs as not seen', () => {
    const cache = new DedupCache();
    expect(cache.hasSeen(1, 1)).toBe(false);
  });

  it('reports a marked pair as seen', () => {
    const cache = new DedupCache();
    cache.markSeen(1, 1);
    expect(cache.hasSeen(1, 1)).toBe(true);
  });

  it('treats different sender/nonce combinations independently', () => {
    const cache = new DedupCache();
    cache.markSeen(1, 1);
    expect(cache.hasSeen(1, 2)).toBe(false);
    expect(cache.hasSeen(2, 1)).toBe(false);
  });

  it('expires entries after the configured TTL', () => {
    let currentTime = 0;
    const cache = new DedupCache(1000, () => currentTime);
    cache.markSeen(1, 1);
    expect(cache.hasSeen(1, 1)).toBe(true);
    currentTime = 1001;
    expect(cache.hasSeen(1, 1)).toBe(false);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/protocol/dedup.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `src/protocol/dedup.ts`**

```typescript
export class DedupCache {
  private seen = new Map<string, number>();

  constructor(
    private ttlMs: number = 5 * 60 * 1000,
    private now: () => number = Date.now
  ) {}

  private key(senderId: number, nonce: number): string {
    return `${senderId}:${nonce}`;
  }

  hasSeen(senderId: number, nonce: number): boolean {
    this.evictExpired();
    return this.seen.has(this.key(senderId, nonce));
  }

  markSeen(senderId: number, nonce: number): void {
    this.seen.set(this.key(senderId, nonce), this.now() + this.ttlMs);
  }

  private evictExpired(): void {
    const nowMs = this.now();
    for (const [key, expiry] of this.seen) {
      if (expiry <= nowMs) this.seen.delete(key);
    }
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/protocol/dedup.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/protocol/dedup.ts tests/protocol/dedup.test.ts
git commit -m "feat: add TTL-based dedup cache for seen packets"
```

---

### Task 7: Tone Table & Acoustic Encoder

**Files:**
- Create: `src/audio/tones.ts`
- Create: `src/audio/encoder.ts`
- Test: `tests/audio/encoder.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `tones.ts`: `SAMPLE_RATE = 48000`, `SYMBOL_DURATION_S = 0.075`, `BITS_PER_SYMBOL = 3`, `SYMBOL_FREQUENCIES: number[]` (8 tones), `PREAMBLE_FREQUENCIES: [number, number]`, `PREAMBLE_REPEATS = 4`, `PREAMBLE_TONE_DURATION_S = 0.05`.
  - `encoder.ts`: `function encodePacketToSamples(bytes: Uint8Array): Float32Array`, `function samplesToAudioBuffer(samples: Float32Array, audioContext: BaseAudioContext): AudioBuffer`.

- [ ] **Step 1: Write the failing tests**

```typescript
// tests/audio/encoder.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/audio/encoder.test.ts`
Expected: FAIL — modules do not exist.

- [ ] **Step 3: Implement `src/audio/tones.ts`**

```typescript
export const SAMPLE_RATE = 48000;
export const SYMBOL_DURATION_S = 0.075;
export const BITS_PER_SYMBOL = 3;

// 8 tones spaced 250Hz apart in the 18.0-19.75kHz band: above typical adult
// hearing (~17-18kHz) while staying inside the range most phone speakers
// and mics still reproduce.
export const SYMBOL_FREQUENCIES = [
  18000, 18250, 18500, 18750, 19000, 19250, 19500, 19750,
];

// Alternating two-tone chirp, distinct from any data symbol pair, so a
// listener can detect "a message is starting" before decoding symbols.
export const PREAMBLE_FREQUENCIES: [number, number] = [19875, 17750];
export const PREAMBLE_REPEATS = 4;
export const PREAMBLE_TONE_DURATION_S = 0.05;
```

- [ ] **Step 4: Implement `src/audio/encoder.ts`**

```typescript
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
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/audio/encoder.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 6: Commit**

```bash
git add src/audio/tones.ts src/audio/encoder.ts tests/audio/encoder.test.ts
git commit -m "feat: add FSK tone table and acoustic packet encoder"
```

---

### Task 8: Acoustic Decoder & Round-Trip Validation

**Files:**
- Create: `src/audio/decoder.ts`
- Test: `tests/audio/decoder.test.ts`

**Interfaces:**
- Consumes: `SAMPLE_RATE`, `SYMBOL_DURATION_S`, `BITS_PER_SYMBOL`, `SYMBOL_FREQUENCIES`, `PREAMBLE_FREQUENCIES`, `PREAMBLE_REPEATS`, `PREAMBLE_TONE_DURATION_S` from `tones.ts`; `BitReader` from `bits.ts`; `packetByteLength` from `packet.ts`; `encodePacketToSamples` from `encoder.ts` (test-only).
- Produces: `function decodeSamplesToBytes(samples: Float32Array): Uint8Array | null` — returns the decoded packet bytes (including checksum byte) or `null` if no valid preamble is found or the buffer ends before decoding completes. Does **not** itself validate the checksum — callers pass the result to `parsePacket` (Task 5) for that.

**Design note:** This is the one piece of core logic where a real round-trip test (encode → decode → compare) is possible without physical hardware, because the decoder operates on a plain `Float32Array` — the same abstraction the encoder produces. Real-world noise/attenuation tuning happens later during physical bench testing (Task 14), not here.

- [ ] **Step 1: Write the failing tests**

```typescript
// tests/audio/decoder.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/audio/decoder.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `src/audio/decoder.ts`**

```typescript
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/audio/decoder.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/audio/decoder.ts tests/audio/decoder.test.ts
git commit -m "feat: add Goertzel-based acoustic decoder with preamble search"
```

---

### Task 9: Mesh Relay Engine

**Files:**
- Create: `src/relay/relayEngine.ts`
- Test: `tests/relay/relayEngine.test.ts`

**Interfaces:**
- Consumes: `buildPacket`, `parsePacket`, `Packet` from `packet.ts`; `DedupCache` from `dedup.ts`.
- Produces:
  ```typescript
  interface RelayEngineOptions {
    homeChannelCode: number;
    jitterMinMs: number;
    jitterMaxMs: number;
    dedupCache?: DedupCache;
    randomFn?: () => number;
    scheduleFn?: (fn: () => void, delayMs: number) => void;
    isChannelBusy?: () => boolean;
    onDisplay: (packet: Packet) => void;
    onTransmit: (bytes: Uint8Array) => void;
  }
  class MeshRelayEngine {
    constructor(options: RelayEngineOptions);
    handleDecodedBytes(bytes: Uint8Array): void;
    send(packet: Omit<Packet, 'channelCode' | 'nonce'> & { nonce?: number }): void;
  }
  ```

- [ ] **Step 1: Write the failing tests**

```typescript
// tests/relay/relayEngine.test.ts
import { describe, it, expect, vi } from 'vitest';
import { MeshRelayEngine } from '../../src/relay/relayEngine';
import { buildPacket, parsePacket, type Packet } from '../../src/protocol/packet';

function makeEngine(overrides: Partial<ConstructorParameters<typeof MeshRelayEngine>[0]> = {}) {
  const onDisplay = vi.fn();
  const onTransmit = vi.fn();
  const scheduled: Array<{ fn: () => void; delayMs: number }> = [];
  const engine = new MeshRelayEngine({
    homeChannelCode: 42718,
    jitterMinMs: 300,
    jitterMaxMs: 3000,
    randomFn: () => 0.5,
    scheduleFn: (fn, delayMs) => scheduled.push({ fn, delayMs }),
    isChannelBusy: () => false,
    onDisplay,
    onTransmit,
    ...overrides,
  });
  return { engine, onDisplay, onTransmit, scheduled };
}

describe('MeshRelayEngine.handleDecodedBytes', () => {
  it('displays and schedules a relay for a new, matching-channel packet with ttl > 0', () => {
    const { engine, onDisplay, onTransmit, scheduled } = makeEngine();
    const packet: Packet = { channelCode: 42718, senderId: 1, messageType: 0, nonce: 1, ttl: 3 };
    engine.handleDecodedBytes(buildPacket(packet));

    expect(onDisplay).toHaveBeenCalledWith(packet);
    expect(scheduled).toHaveLength(1);

    scheduled[0].fn();
    expect(onTransmit).toHaveBeenCalledTimes(1);
    const relayed = parsePacket(onTransmit.mock.calls[0][0]);
    expect(relayed?.ttl).toBe(2);
    expect(relayed?.senderId).toBe(1);
  });

  it('relays packets from other channels without displaying them', () => {
    const { engine, onDisplay, onTransmit, scheduled } = makeEngine();
    const packet: Packet = { channelCode: 1, senderId: 1, messageType: 0, nonce: 1, ttl: 3 };
    engine.handleDecodedBytes(buildPacket(packet));

    expect(onDisplay).not.toHaveBeenCalled();
    scheduled[0].fn();
    expect(onTransmit).toHaveBeenCalledTimes(1);
  });

  it('does not relay when ttl is 0', () => {
    const { engine, onDisplay, scheduled } = makeEngine();
    const packet: Packet = { channelCode: 42718, senderId: 1, messageType: 0, nonce: 1, ttl: 0 };
    engine.handleDecodedBytes(buildPacket(packet));

    expect(onDisplay).toHaveBeenCalledWith(packet);
    expect(scheduled).toHaveLength(0);
  });

  it('ignores a duplicate (senderId, nonce) pair', () => {
    const { engine, onDisplay, scheduled } = makeEngine();
    const packet: Packet = { channelCode: 42718, senderId: 1, messageType: 0, nonce: 1, ttl: 3 };
    engine.handleDecodedBytes(buildPacket(packet));
    engine.handleDecodedBytes(buildPacket(packet));

    expect(onDisplay).toHaveBeenCalledTimes(1);
    expect(scheduled).toHaveLength(1);
  });

  it('skips the relay transmission if the channel is busy when the timer fires', () => {
    const { engine, onTransmit, scheduled } = makeEngine({ isChannelBusy: () => true });
    const packet: Packet = { channelCode: 42718, senderId: 1, messageType: 0, nonce: 1, ttl: 3 };
    engine.handleDecodedBytes(buildPacket(packet));
    scheduled[0].fn();

    expect(onTransmit).not.toHaveBeenCalled();
  });

  it('drops a packet with an invalid checksum without calling onDisplay or scheduling', () => {
    const { engine, onDisplay, scheduled } = makeEngine();
    const packet: Packet = { channelCode: 42718, senderId: 1, messageType: 0, nonce: 1, ttl: 3 };
    const bytes = buildPacket(packet);
    bytes[bytes.length - 1] ^= 0xff;
    engine.handleDecodedBytes(bytes);

    expect(onDisplay).not.toHaveBeenCalled();
    expect(scheduled).toHaveLength(0);
  });
});

describe('MeshRelayEngine.send', () => {
  it('transmits immediately on the home channel', () => {
    const { engine, onTransmit } = makeEngine();
    engine.send({ senderId: 9, messageType: 0, ttl: 6 });

    expect(onTransmit).toHaveBeenCalledTimes(1);
    const sent = parsePacket(onTransmit.mock.calls[0][0]);
    expect(sent?.channelCode).toBe(42718);
    expect(sent?.senderId).toBe(9);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/relay/relayEngine.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `src/relay/relayEngine.ts`**

```typescript
import { buildPacket, parsePacket, type Packet } from '../protocol/packet';
import { DedupCache } from '../protocol/dedup';

export interface RelayEngineOptions {
  homeChannelCode: number;
  jitterMinMs: number;
  jitterMaxMs: number;
  dedupCache?: DedupCache;
  randomFn?: () => number;
  scheduleFn?: (fn: () => void, delayMs: number) => void;
  isChannelBusy?: () => boolean;
  onDisplay: (packet: Packet) => void;
  onTransmit: (bytes: Uint8Array) => void;
}

export class MeshRelayEngine {
  private dedup: DedupCache;
  private randomFn: () => number;
  private scheduleFn: (fn: () => void, delayMs: number) => void;
  private isChannelBusy: () => boolean;

  constructor(private options: RelayEngineOptions) {
    this.dedup = options.dedupCache ?? new DedupCache();
    this.randomFn = options.randomFn ?? Math.random;
    this.scheduleFn = options.scheduleFn ?? ((fn, delayMs) => setTimeout(fn, delayMs));
    this.isChannelBusy = options.isChannelBusy ?? (() => false);
  }

  handleDecodedBytes(bytes: Uint8Array): void {
    const packet = parsePacket(bytes);
    if (!packet) return;

    if (this.dedup.hasSeen(packet.senderId, packet.nonce)) return;
    this.dedup.markSeen(packet.senderId, packet.nonce);

    if (packet.channelCode === this.options.homeChannelCode) {
      this.options.onDisplay(packet);
    }

    if (packet.ttl > 0) {
      this.scheduleRelay(packet);
    }
  }

  private scheduleRelay(packet: Packet): void {
    const { jitterMinMs, jitterMaxMs } = this.options;
    const jitter = jitterMinMs + this.randomFn() * (jitterMaxMs - jitterMinMs);
    this.scheduleFn(() => {
      if (this.isChannelBusy()) return;
      const relayPacket: Packet = { ...packet, ttl: packet.ttl - 1 };
      this.options.onTransmit(buildPacket(relayPacket));
    }, jitter);
  }

  send(packet: Omit<Packet, 'channelCode' | 'nonce'> & { nonce?: number }): void {
    const nonce = packet.nonce ?? Math.floor(this.randomFn() * 65536);
    const fullPacket: Packet = { ...packet, channelCode: this.options.homeChannelCode, nonce };
    this.dedup.markSeen(fullPacket.senderId, fullPacket.nonce);
    this.options.onTransmit(buildPacket(fullPacket));
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/relay/relayEngine.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/relay/relayEngine.ts tests/relay/relayEngine.test.ts
git commit -m "feat: add mesh relay engine with dedup, TTL, and jittered relay scheduling"
```

---

### Task 10: Identity & Local Storage

**Files:**
- Create: `src/identity/identity.ts`
- Test: `tests/identity/identity.test.ts`

**Interfaces:**
- Consumes: nothing (uses the standard `Storage` interface, injectable for tests).
- Produces:
  - `function getOrCreateSenderId(storage?: Storage): number`
  - `function getNickname(storage?: Storage): string | null`
  - `function setNickname(nickname: string, storage?: Storage): void`
  - `function getChannelCode(storage?: Storage): number | null`
  - `function setChannelCode(code: number, storage?: Storage): void`
  - `function generateChannelCode(randomFn?: () => number): number` — returns 0-99999.
  - `function learnNickname(senderId: number, nickname: string, storage?: Storage): void`
  - `function lookupNickname(senderId: number, storage?: Storage): string` — falls back to `#<senderId>` if unknown.

- [ ] **Step 1: Write the failing tests**

```typescript
// tests/identity/identity.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import {
  getOrCreateSenderId,
  getNickname,
  setNickname,
  getChannelCode,
  setChannelCode,
  generateChannelCode,
  learnNickname,
  lookupNickname,
} from '../../src/identity/identity';

class FakeStorage implements Storage {
  private store = new Map<string, string>();
  get length() { return this.store.size; }
  clear(): void { this.store.clear(); }
  getItem(key: string): string | null { return this.store.has(key) ? this.store.get(key)! : null; }
  key(index: number): string | null { return Array.from(this.store.keys())[index] ?? null; }
  removeItem(key: string): void { this.store.delete(key); }
  setItem(key: string, value: string): void { this.store.set(key, value); }
}

describe('identity', () => {
  let storage: FakeStorage;
  beforeEach(() => { storage = new FakeStorage(); });

  it('creates a senderId once and reuses it on subsequent calls', () => {
    const id1 = getOrCreateSenderId(storage);
    const id2 = getOrCreateSenderId(storage);
    expect(id1).toBe(id2);
    expect(id1).toBeGreaterThanOrEqual(0);
    expect(id1).toBeLessThan(65536);
  });

  it('round-trips a nickname, truncated to 15 characters', () => {
    setNickname('A Very Long Nickname Indeed', storage);
    expect(getNickname(storage)).toBe('A Very Long Nic'.slice(0, 15));
  });

  it('returns null for an unset nickname', () => {
    expect(getNickname(storage)).toBeNull();
  });

  it('round-trips a channel code', () => {
    setChannelCode(42718, storage);
    expect(getChannelCode(storage)).toBe(42718);
  });

  it('generates a channel code in the 0-99999 range', () => {
    const code = generateChannelCode(() => 0.999999);
    expect(code).toBeGreaterThanOrEqual(0);
    expect(code).toBeLessThanOrEqual(99999);
  });

  it('learns and looks up a nickname by senderId', () => {
    learnNickname(123, 'SAM', storage);
    expect(lookupNickname(123, storage)).toBe('SAM');
  });

  it('falls back to a formatted id for an unknown senderId', () => {
    expect(lookupNickname(999, storage)).toBe('#999');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/identity/identity.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `src/identity/identity.ts`**

```typescript
const SENDER_ID_KEY = 'sonic-talk:senderId';
const NICKNAME_KEY = 'sonic-talk:nickname';
const CHANNEL_CODE_KEY = 'sonic-talk:channelCode';
const KNOWN_NICKNAMES_KEY = 'sonic-talk:knownNicknames';

function defaultStorage(): Storage {
  return localStorage;
}

export function getOrCreateSenderId(storage: Storage = defaultStorage()): number {
  const existing = storage.getItem(SENDER_ID_KEY);
  if (existing !== null) return Number(existing);
  const id = Math.floor(Math.random() * 65536);
  storage.setItem(SENDER_ID_KEY, String(id));
  return id;
}

export function getNickname(storage: Storage = defaultStorage()): string | null {
  return storage.getItem(NICKNAME_KEY);
}

export function setNickname(nickname: string, storage: Storage = defaultStorage()): void {
  storage.setItem(NICKNAME_KEY, nickname.slice(0, 15));
}

export function getChannelCode(storage: Storage = defaultStorage()): number | null {
  const raw = storage.getItem(CHANNEL_CODE_KEY);
  return raw !== null ? Number(raw) : null;
}

export function setChannelCode(code: number, storage: Storage = defaultStorage()): void {
  storage.setItem(CHANNEL_CODE_KEY, String(code));
}

export function generateChannelCode(randomFn: () => number = Math.random): number {
  return Math.floor(randomFn() * 100000);
}

interface KnownNicknames {
  [senderId: string]: string;
}

function loadKnownNicknames(storage: Storage): KnownNicknames {
  const raw = storage.getItem(KNOWN_NICKNAMES_KEY);
  return raw ? JSON.parse(raw) : {};
}

export function learnNickname(senderId: number, nickname: string, storage: Storage = defaultStorage()): void {
  const known = loadKnownNicknames(storage);
  known[String(senderId)] = nickname;
  storage.setItem(KNOWN_NICKNAMES_KEY, JSON.stringify(known));
}

export function lookupNickname(senderId: number, storage: Storage = defaultStorage()): string {
  const known = loadKnownNicknames(storage);
  return known[String(senderId)] ?? `#${senderId}`;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/identity/identity.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/identity/identity.ts tests/identity/identity.test.ts
git commit -m "feat: add local identity storage for senderId, nickname, and channel code"
```

---

### Task 11: Live Audio Runtime

**Files:**
- Create: `src/audio/runtime.ts`

**Interfaces:**
- Consumes: `encodePacketToSamples`, `samplesToAudioBuffer` from `encoder.ts`; `decodeSamplesToBytes` from `decoder.ts`; `SAMPLE_RATE` from `tones.ts`.
- Produces:
  ```typescript
  class AudioRuntime {
    constructor(onPacketBytes: (bytes: Uint8Array) => void);
    start(): Promise<void>;
    stop(): void;
    transmit(bytes: Uint8Array): void;
    isChannelBusy(): boolean;
  }
  ```

**Note:** This task has no automated tests — `AudioContext`/`getUserMedia` require real browser audio hardware that jsdom cannot simulate meaningfully. Per the spec's Testing Approach, this is validated manually in Task 14. This task's own verification step is a manual smoke check.

- [ ] **Step 1: Implement `src/audio/runtime.ts`**

```typescript
import { encodePacketToSamples, samplesToAudioBuffer } from './encoder';
import { decodeSamplesToBytes } from './decoder';
import { SAMPLE_RATE, SYMBOL_DURATION_S } from './tones';

const ROLLING_BUFFER_SECONDS = 3; // enough to hold one full custom-text packet
const DECODE_ATTEMPT_INTERVAL_MS = SYMBOL_DURATION_S * 1000;

export class AudioRuntime {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private scriptNode: ScriptProcessorNode | null = null;
  private rollingBuffer: Float32Array;
  private writePos = 0;
  private lastDecodeAttempt = 0;
  private busyUntil = 0;

  constructor(private onPacketBytes: (bytes: Uint8Array) => void) {
    this.rollingBuffer = new Float32Array(Math.round(SAMPLE_RATE * ROLLING_BUFFER_SECONDS));
  }

  async start(): Promise<void> {
    this.audioContext = new AudioContext();
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });

    const source = this.audioContext.createMediaStreamSource(this.mediaStream);
    this.scriptNode = this.audioContext.createScriptProcessor(4096, 1, 1);
    const silentGain = this.audioContext.createGain();
    silentGain.gain.value = 0;

    source.connect(this.scriptNode);
    this.scriptNode.connect(silentGain);
    silentGain.connect(this.audioContext.destination);

    this.scriptNode.onaudioprocess = (event) => this.handleAudioProcess(event);
  }

  stop(): void {
    this.scriptNode?.disconnect();
    this.mediaStream?.getTracks().forEach((track) => track.stop());
    void this.audioContext?.close();
    this.scriptNode = null;
    this.mediaStream = null;
    this.audioContext = null;
  }

  isChannelBusy(): boolean {
    return performance.now() < this.busyUntil;
  }

  transmit(bytes: Uint8Array): void {
    if (!this.audioContext) return;
    const samples = encodePacketToSamples(bytes);
    const buffer = samplesToAudioBuffer(samples, this.audioContext);
    const source = this.audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(this.audioContext.destination);
    source.start();
    this.busyUntil = performance.now() + (samples.length / SAMPLE_RATE) * 1000;
  }

  private handleAudioProcess(event: AudioProcessingEvent): void {
    const input = event.inputBuffer.getChannelData(0);
    for (let i = 0; i < input.length; i++) {
      this.rollingBuffer[this.writePos] = input[i];
      this.writePos = (this.writePos + 1) % this.rollingBuffer.length;
    }

    const now = performance.now();
    if (now - this.lastDecodeAttempt < DECODE_ATTEMPT_INTERVAL_MS) return;
    this.lastDecodeAttempt = now;

    const bytes = decodeSamplesToBytes(this.linearizeRollingBuffer());
    if (bytes) this.onPacketBytes(bytes);
  }

  private linearizeRollingBuffer(): Float32Array {
    const out = new Float32Array(this.rollingBuffer.length);
    out.set(this.rollingBuffer.subarray(this.writePos));
    out.set(this.rollingBuffer.subarray(0, this.writePos), this.rollingBuffer.length - this.writePos);
    return out;
  }
}
```

- [ ] **Step 2: Manually verify it compiles and instantiates cleanly**

Run: `npx tsc --noEmit`
Expected: no type errors. (Behavioral verification happens in Task 14 with real devices.)

- [ ] **Step 3: Commit**

```bash
git add src/audio/runtime.ts
git commit -m "feat: add live AudioContext/getUserMedia runtime wiring encoder and decoder"
```

---

### Task 12: UI — Onboarding & Home Screen

**Files:**
- Create: `src/ui/onboarding.ts`
- Create: `src/ui/home.ts`
- Create: `src/ui/presets.ts`
- Test: `tests/ui/presets.test.ts`

**Interfaces:**
- Consumes: `getNickname`, `setNickname`, `getChannelCode`, `setChannelCode`, `generateChannelCode` from `identity.ts`.
- Produces:
  - `presets.ts`: `interface PresetDefinition { messageType: number; label: string }`, `const DEFAULT_PRESETS: PresetDefinition[]`, `function remainingChars(text: string, limit: number): number`.
  - `onboarding.ts`: `function renderOnboarding(container: HTMLElement, onComplete: () => void): void` — renders nickname + channel code join/create form; calls `setNickname`/`setChannelCode` and `onComplete()` on submit.
  - `home.ts`: `function renderHome(container: HTMLElement, deps: { presets: PresetDefinition[]; onSendPreset: (messageType: number) => void; onSendCustom: (text: string) => void }): void`.

- [ ] **Step 1: Write the failing test for the pure logic**

```typescript
// tests/ui/presets.test.ts
import { describe, it, expect } from 'vitest';
import { DEFAULT_PRESETS, remainingChars } from '../../src/ui/presets';

describe('DEFAULT_PRESETS', () => {
  it('has unique message types within the preset range (0-13)', () => {
    const types = DEFAULT_PRESETS.map((p) => p.messageType);
    expect(new Set(types).size).toBe(types.length);
    for (const t of types) {
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(13);
    }
  });
});

describe('remainingChars', () => {
  it('counts characters left before the limit', () => {
    expect(remainingChars('HELLO', 15)).toBe(10);
  });

  it('returns a negative number when over the limit', () => {
    expect(remainingChars('THIS IS WAY TOO LONG', 15)).toBe(-5);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/ui/presets.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `src/ui/presets.ts`**

```typescript
export interface PresetDefinition {
  messageType: number;
  label: string;
}

export const DEFAULT_PRESETS: PresetDefinition[] = [
  { messageType: 0, label: "I'm here" },
  { messageType: 1, label: 'Meet at basecamp' },
  { messageType: 2, label: 'Need help' },
  { messageType: 3, label: 'All clear' },
  { messageType: 4, label: 'Heading back' },
  { messageType: 5, label: 'Low battery' },
];

export function remainingChars(text: string, limit: number): number {
  return limit - text.length;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/ui/presets.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Implement `src/ui/onboarding.ts`**

```typescript
import { setNickname, setChannelCode, getChannelCode, generateChannelCode } from '../identity/identity';

export function renderOnboarding(container: HTMLElement, onComplete: () => void): void {
  const suggestedCode = getChannelCode() ?? generateChannelCode();

  container.innerHTML = `
    <div class="screen onboarding">
      <h1>Sonic Talk</h1>
      <p class="hint">No internet, no Bluetooth, no Wi-Fi — messages travel as sound between nearby phones.</p>
      <label>
        Nickname
        <input id="nickname-input" maxlength="15" placeholder="Your name" />
      </label>
      <label>
        Channel code
        <input id="channel-input" inputmode="numeric" maxlength="5" value="${suggestedCode}" />
      </label>
      <p class="hint">Share this code with your group so you all join the same channel.</p>
      <button id="join-button">Join</button>
    </div>
  `;

  const joinButton = container.querySelector<HTMLButtonElement>('#join-button')!;
  joinButton.addEventListener('click', () => {
    const nickname = container.querySelector<HTMLInputElement>('#nickname-input')!.value.trim();
    const channelRaw = container.querySelector<HTMLInputElement>('#channel-input')!.value.trim();
    const channelCode = Number(channelRaw);

    if (!nickname || Number.isNaN(channelCode) || channelCode < 0 || channelCode > 99999) {
      window.alert('Enter a nickname and a valid 5-digit channel code.');
      return;
    }

    setNickname(nickname);
    setChannelCode(channelCode);
    onComplete();
  });
}
```

- [ ] **Step 6: Implement `src/ui/home.ts`**

```typescript
import { DEFAULT_PRESETS, remainingChars, type PresetDefinition } from './presets';

const CUSTOM_TEXT_LIMIT = 15;

export interface HomeDeps {
  presets?: PresetDefinition[];
  onSendPreset: (messageType: number) => void;
  onSendCustom: (text: string) => void;
}

export function renderHome(container: HTMLElement, deps: HomeDeps): void {
  const presets = deps.presets ?? DEFAULT_PRESETS;

  container.innerHTML = `
    <div class="screen home">
      <div id="status-slot"></div>
      <div class="preset-grid">
        ${presets
          .map((p) => `<button class="preset-button" data-message-type="${p.messageType}">${p.label}</button>`)
          .join('')}
      </div>
      <div class="custom-message">
        <input id="custom-input" maxlength="${CUSTOM_TEXT_LIMIT}" placeholder="Custom message" />
        <span id="char-counter">${CUSTOM_TEXT_LIMIT}</span>
        <button id="send-custom-button">Send</button>
      </div>
      <div id="feed-slot"></div>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('.preset-button').forEach((button) => {
    button.addEventListener('click', () => {
      deps.onSendPreset(Number(button.dataset.messageType));
    });
  });

  const customInput = container.querySelector<HTMLInputElement>('#custom-input')!;
  const charCounter = container.querySelector<HTMLSpanElement>('#char-counter')!;
  customInput.addEventListener('input', () => {
    charCounter.textContent = String(remainingChars(customInput.value, CUSTOM_TEXT_LIMIT));
  });

  container.querySelector<HTMLButtonElement>('#send-custom-button')!.addEventListener('click', () => {
    const text = customInput.value.trim();
    if (!text) return;
    deps.onSendCustom(text);
    customInput.value = '';
    charCounter.textContent = String(CUSTOM_TEXT_LIMIT);
  });
}
```

- [ ] **Step 7: Commit**

```bash
git add src/ui/onboarding.ts src/ui/home.ts src/ui/presets.ts tests/ui/presets.test.ts
git commit -m "feat: add onboarding and home screen UI"
```

---

### Task 13: UI — Feed, Status, App Wiring, PWA Shell

**Files:**
- Create: `src/ui/feed.ts`
- Create: `src/ui/status.ts`
- Create: `src/ui/app.ts`
- Create: `src/styles.css`
- Modify: `src/main.ts`

**Interfaces:**
- Consumes: `renderOnboarding` from `onboarding.ts`; `renderHome` from `home.ts`; `DEFAULT_PRESETS` from `presets.ts`; `MeshRelayEngine` from `relayEngine.ts`; `AudioRuntime` from `runtime.ts`; `getOrCreateSenderId`, `getNickname`, `getChannelCode`, `learnNickname`, `lookupNickname` from `identity.ts`; `IDENTITY_ANNOUNCE_TYPE` from `packet.ts`.
- Produces:
  - `feed.ts`: `function renderFeedEntry(packet: { senderId: number; messageType: number; text?: string }, nickname: string): string` (returns an HTML string for one feed row), `function appendFeedEntry(container: HTMLElement, html: string): void`.
  - `status.ts`: `function renderListeningStatus(container: HTMLElement, channelCode: number): void`, `function renderVolumeWarning(container: HTMLElement): void`.
  - `app.ts`: `function startApp(root: HTMLElement): Promise<void>` — the only export other modules/tests need; wires onboarding → home, starts `AudioRuntime`, creates `MeshRelayEngine`, requests a Wake Lock, and periodically sends an identity-announce packet.

- [ ] **Step 1: Implement `src/ui/feed.ts`**

```typescript
import { DEFAULT_PRESETS } from './presets';
import { IDENTITY_ANNOUNCE_TYPE, CUSTOM_TEXT_TYPE } from '../protocol/packet';

function labelForMessageType(messageType: number, text?: string): string {
  if (messageType === CUSTOM_TEXT_TYPE) return text ?? '';
  if (messageType === IDENTITY_ANNOUNCE_TYPE) return `joined as ${text ?? '?'}`;
  return DEFAULT_PRESETS.find((p) => p.messageType === messageType)?.label ?? 'Unknown message';
}

export function renderFeedEntry(
  packet: { senderId: number; messageType: number; text?: string },
  nickname: string
): string {
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const emphasis = packet.messageType === 2 ? ' feed-entry--urgent' : '';
  return `
    <div class="feed-entry${emphasis}">
      <span class="feed-entry__nickname">${nickname}</span>
      <span class="feed-entry__text">${labelForMessageType(packet.messageType, packet.text)}</span>
      <span class="feed-entry__time">${time}</span>
    </div>
  `;
}

export function appendFeedEntry(container: HTMLElement, html: string): void {
  container.insertAdjacentHTML('afterbegin', html);
}
```

- [ ] **Step 2: Implement `src/ui/status.ts`**

```typescript
export function renderListeningStatus(container: HTMLElement, channelCode: number): void {
  container.innerHTML = `<div class="status status--listening">Listening on channel ${channelCode}</div>`;
}

export function renderVolumeWarning(container: HTMLElement): void {
  container.insertAdjacentHTML(
    'beforeend',
    `
    <div class="status status--warning">
      Turn your volume up and keep this tab open — Sonic Talk sends and receives messages as sound.
    </div>
  `
  );
}
```

- [ ] **Step 3: Implement `src/ui/app.ts`**

```typescript
import { renderOnboarding } from './onboarding';
import { renderHome } from './home';
import { renderFeedEntry, appendFeedEntry } from './feed';
import { renderListeningStatus, renderVolumeWarning } from './status';
import { AudioRuntime } from '../audio/runtime';
import { MeshRelayEngine } from '../relay/relayEngine';
import { IDENTITY_ANNOUNCE_TYPE, CUSTOM_TEXT_TYPE, type Packet } from '../protocol/packet';
import {
  getOrCreateSenderId,
  getNickname,
  getChannelCode,
  learnNickname,
  lookupNickname,
} from '../identity/identity';

const IDENTITY_ANNOUNCE_INTERVAL_MS = 2 * 60 * 1000;
const RELAY_JITTER_MIN_MS = 300;
const RELAY_JITTER_MAX_MS = 3000;
const INITIAL_TTL = 6;

export async function startApp(root: HTMLElement): Promise<void> {
  if (getNickname() === null || getChannelCode() === null) {
    renderOnboarding(root, () => startApp(root));
    return;
  }

  const senderId = getOrCreateSenderId();
  const channelCode = getChannelCode()!;
  const nickname = getNickname()!;

  renderHome(root, {
    onSendPreset: (messageType) => relay.send({ senderId, messageType, ttl: INITIAL_TTL }),
    onSendCustom: (text) => relay.send({ senderId, messageType: CUSTOM_TEXT_TYPE, ttl: INITIAL_TTL, text }),
  });

  const statusSlot = root.querySelector<HTMLElement>('#status-slot')!;
  const feedSlot = root.querySelector<HTMLElement>('#feed-slot')!;
  renderListeningStatus(statusSlot, channelCode);
  renderVolumeWarning(statusSlot);

  const runtime = new AudioRuntime((bytes) => relay.handleDecodedBytes(bytes));

  const relay = new MeshRelayEngine({
    homeChannelCode: channelCode,
    jitterMinMs: RELAY_JITTER_MIN_MS,
    jitterMaxMs: RELAY_JITTER_MAX_MS,
    isChannelBusy: () => runtime.isChannelBusy(),
    onTransmit: (bytes) => runtime.transmit(bytes),
    onDisplay: (packet: Packet) => {
      if (packet.messageType === IDENTITY_ANNOUNCE_TYPE) {
        learnNickname(packet.senderId, packet.text ?? `#${packet.senderId}`);
      }
      appendFeedEntry(feedSlot, renderFeedEntry(packet, lookupNickname(packet.senderId)));
    },
  });

  await runtime.start();
  await requestWakeLock();

  const announce = () => relay.send({ senderId, messageType: IDENTITY_ANNOUNCE_TYPE, ttl: INITIAL_TTL, text: nickname });
  announce();
  setInterval(announce, IDENTITY_ANNOUNCE_INTERVAL_MS);
}

async function requestWakeLock(): Promise<void> {
  if (!('wakeLock' in navigator)) return;
  try {
    await (navigator as Navigator & { wakeLock: { request(type: 'screen'): Promise<unknown> } }).wakeLock.request('screen');
  } catch {
    // Wake Lock is best-effort; screen may still sleep on unsupported devices.
  }
}
```

- [ ] **Step 4: Implement `src/styles.css`**

```css
:root {
  color-scheme: dark;
  font-family: system-ui, sans-serif;
}

body {
  margin: 0;
  background: #0b1220;
  color: #e6f1ef;
}

.screen {
  max-width: 480px;
  margin: 0 auto;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

label {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

input, button {
  font-size: 1rem;
  padding: 0.6rem;
  border-radius: 0.5rem;
  border: 1px solid #2a3a4a;
}

button {
  background: #4fd1c5;
  color: #0b1220;
  font-weight: 600;
  cursor: pointer;
}

.preset-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.status--warning {
  background: #4a2a0b;
  color: #ffd9a0;
  padding: 0.5rem;
  border-radius: 0.5rem;
}

.status--listening {
  color: #4fd1c5;
  font-size: 0.9rem;
}

.feed-entry {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.4rem 0;
  border-bottom: 1px solid #1c2733;
}

.feed-entry--urgent {
  color: #ff6b6b;
  font-weight: 700;
}

.hint {
  font-size: 0.85rem;
  opacity: 0.8;
}
```

- [ ] **Step 5: Update `src/main.ts`**

```typescript
import './styles.css';
import { startApp } from './ui/app';

void startApp(document.querySelector<HTMLDivElement>('#app')!);
```

- [ ] **Step 6: Run the full test suite to confirm nothing broke**

Run: `npx vitest run`
Expected: PASS (all tests from Tasks 2-10 and 12 still pass)

- [ ] **Step 7: Commit**

```bash
git add src/ui/feed.ts src/ui/status.ts src/ui/app.ts src/styles.css src/main.ts
git commit -m "feat: wire onboarding, home, feed, and audio runtime into a running app"
```

---

### Task 14: Manual Bench Test Checklist

**Files:**
- Create: `docs/superpowers/plans/bench-test-checklist.md`

**Interfaces:**
- Consumes: the running app from Task 13 (`npm run dev`, opened on 2+ physical phones).
- Produces: a written record of measured single-hop and multi-hop reliability, used to tune `SYMBOL_DURATION_S`, `SYMBOL_FREQUENCIES`, and `INITIAL_TTL` if needed.

This is the physical validation step the spec's Testing Approach calls for — it cannot be automated. Real air, real speakers, real microphones.

- [ ] **Step 1: Run the dev server and open it on two physical phones**

Run: `npm run dev -- --host`
Then open the printed LAN URL on two phones on the same Wi-Fi (Wi-Fi is only used to load the page itself — actual messaging happens over sound once loaded). Join both phones to the same channel code.

- [ ] **Step 2: Single-hop distance test**

At 1m, 3m, and 5m apart in a quiet room, send each default preset from phone A and confirm it appears on phone B. Record success/failure per distance in the checklist file below.

- [ ] **Step 3: Noise-condition test**

Repeat the 3m test with a TV or music playing nearby, and again outdoors with ambient wind. Record results.

- [ ] **Step 4: Custom text test**

Send a 15-character custom message and confirm it decodes correctly (or note which characters garbled).

- [ ] **Step 5: Three-device relay test**

Place phone C out of phone A's direct range but within range of phone B. Send from A, confirm B relays it and C receives it. Confirm C does not receive it a second time (dedup working) and that A doesn't loop it back to itself.

- [ ] **Step 6: Write up results**

```markdown
# Sonic Talk Bench Test Results

Date:
Devices used:

## Single-hop distance
- 1m: <success rate / notes>
- 3m: <success rate / notes>
- 5m: <success rate / notes>

## Noise conditions
- TV/music at 3m: <notes>
- Outdoors/wind at 3m: <notes>

## Custom text (15 chars)
- <notes>

## Three-device relay
- <notes>

## Tuning follow-ups
- <e.g. adjust SYMBOL_DURATION_S, adjust SYMBOL_FREQUENCIES spacing, adjust INITIAL_TTL>
```

- [ ] **Step 7: Commit the results**

```bash
git add docs/superpowers/plans/bench-test-checklist.md
git commit -m "docs: record bench test results for acoustic modem reliability"
```
