# Sonic Talk

An offline, peer-to-peer walkie-talkie PWA. Nearby phones exchange short
preset and custom text messages entirely via near-ultrasonic sound (FSK over
the Web Audio API) — no internet, no Bluetooth pairing, no server round-trip
for delivery. Messages mesh-relay from phone to phone to extend range, and
devices are scoped to private groups via a shared channel code.

Live demo: https://sonic-talk-production.up.railway.app

## How it works

- **Modulation:** messages are encoded as 8-symbol FSK tones in the
  18–20kHz band (`src/audio/tones.ts`, `src/audio/encoder.ts`), decoded with
  a Goertzel-algorithm detector (`src/audio/decoder.ts`).
- **Protocol:** fixed-length binary packets with a CRC-8 checksum
  (`src/protocol/`), including a compact 6-bit character alphabet for
  15-character custom text messages.
- **Mesh relay:** each phone listens continuously and rebroadcasts unseen
  packets (deduped by sender + nonce, TTL-limited, jittered to avoid
  collisions) so messages can hop across multiple devices
  (`src/relay/relayEngine.ts`).
- **Identity & channels:** device nicknames and a shared channel code are
  generated/stored locally (`src/identity/`); only phones on the same
  channel act on each other's packets.

## Running locally

```bash
npm install
npm run dev -- --host   # --host so other phones on your LAN can load the page
```

Open the printed LAN URL on each phone. Wi-Fi is only used to load the app —
once loaded, all messaging happens over sound, so phones need not share a
network afterward.

## Testing

```bash
npm test
```

Automated tests cover the protocol, audio encode/decode, relay, and identity
layers. See `docs/superpowers/plans/bench-test-checklist.md` for the manual
multi-phone bench test checklist (distance, noise, and relay behavior can't
be automated).

## License

MIT — see [LICENSE](LICENSE).
