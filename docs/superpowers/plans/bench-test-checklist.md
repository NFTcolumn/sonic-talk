# Sonic Talk Bench Test Checklist

This is the physical validation step from the design spec's Testing Approach —
it can't be automated and requires 2-3 real phones. Run `npm run dev -- --host`,
open the printed LAN URL on each phone (Wi-Fi is only used to load the page;
actual messaging happens over sound once loaded), and join all phones to the
same channel code.

Fill in the results below as you go. Use the findings in "Tuning follow-ups" to
adjust `SYMBOL_DURATION_S`, `SYMBOL_FREQUENCIES`, or `INITIAL_TTL` in
`src/audio/tones.ts` / `src/ui/app.ts` if reliability is poor.

## Setup

- Date:
- Devices used:

## Single-hop distance

Send each default preset from phone A at each distance, quiet room, and
confirm it appears on phone B.

- 1m: <success rate / notes>
- 3m: <success rate / notes>
- 5m: <success rate / notes>

## Noise conditions

Repeat the 3m test under noise.

- TV/music at 3m: <notes>
- Outdoors/wind at 3m: <notes>

## Custom text (15 chars)

Send a full 15-character custom message and confirm it decodes correctly (or
note which characters garbled).

- <notes>

## Three-device relay

Place phone C out of phone A's direct range but within range of phone B. Send
from A, confirm B relays it and C receives it. Confirm C does not receive it a
second time (dedup working) and that A doesn't loop it back to itself.

- <notes>

## Tuning follow-ups

- <e.g. adjust SYMBOL_DURATION_S, adjust SYMBOL_FREQUENCIES spacing, adjust INITIAL_TTL>
