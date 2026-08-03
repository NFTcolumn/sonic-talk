# Sonic Talk — Ultrasonic Mesh Pager (Design Spec)

**Date:** 2026-08-03
**Status:** Approved for implementation

## Overview

Sonic Talk is an installable mobile web app (PWA) that lets nearby phones exchange short preset or custom messages using near-ultrasonic sound (Web Audio API only) — no internet, no Bluetooth, no WiFi, no server, and no pairing infrastructure of any kind. Any two phones running the app can communicate as long as they can hear each other's speaker, and messages can travel further than one phone's ultrasonic range by hopping through other nearby phones running the app (mesh relay).

Primary use case: groups (camping, hiking, festivals) who want to send short "I'm here" / "meet at X" / "need help" style messages to each other without cell signal or Wi-Fi.

## Goals

- Work identically on Android and iOS mobile browsers (installable PWA), since it only depends on standard Web Audio APIs (`getUserMedia`, `AudioContext`) available on both.
- Require zero network infrastructure — no internet, no Bluetooth, no WiFi, no backend server.
- Extend effective range beyond one phone's ultrasonic reach via mesh relay through other app users.
- Scope messages to a private group via a shared channel code, without requiring relay to be channel-aware (any phone helps relay, only matching-channel phones display).

## Non-Goals

- **Not live/real-time voice.** Acoustic bandwidth (tens of bits/sec) is orders of magnitude too low for streaming audio. This is a short-message pager, not a live walkie-talkie.
- **Not secure/private in a cryptographic sense.** The channel code is a shared-secret-lite scoping mechanism, not encryption. Anyone who knows the channel code (or reverse-engineers the protocol) could listen in.
- **Not reliable background delivery.** The app must be foregrounded, screen on, volume up to send or receive — this is a hard limitation of mobile OS audio/background policies (especially iOS), not a bug to fix later.
- **Not guaranteed delivery.** Fire-and-forget broadcast, like a real radio. No ACK layer; recipients reply with their own message if confirmation is needed.

## Architecture

### Components

1. **Acoustic Modem** — encodes/decodes bit payloads as ultrasonic multi-tone FSK bursts in the ~18-20kHz band. Handles preamble detection (so a listening phone knows a message is starting and can calibrate against the noise floor), symbol timing, and checksum validation.
2. **Message Protocol** — defines the packet format (channel code, sender ID, message type, dedup nonce, hop-count/TTL, checksum, optional custom-text payload); builds outgoing packets and parses/validates incoming ones.
3. **Mesh Relay Engine** — continuously listens via the mic through the Acoustic Modem. On a valid, previously-unseen message: displays it if the channel code matches the phone's joined channel, and/or schedules a relay re-broadcast (with jitter + collision avoidance) if TTL remains.
4. **UI Layer** — onboarding (nickname + channel code), preset message grid, custom message input, incoming message feed, listening-status indicator, volume/foreground warnings.
5. **PWA Shell** — installable web app manifest, service worker (caches the static app shell only — there is no server data to sync, since the app has no backend), Wake Lock API usage to keep the screen alive while in listening mode.

### Data Flow

1. User taps a preset button or submits custom text.
2. Message Protocol builds a packet (channel code, sender ID, message type or custom payload, fresh dedup nonce, initial TTL, checksum).
3. Acoustic Modem encodes the packet into an audio buffer (preamble + FSK-modulated payload) and plays it through the speaker via `AudioContext`.
4. Every nearby phone running the app is continuously sampling its microphone via `getUserMedia`.
5. Acoustic Modem attempts preamble detection and demodulation on the incoming audio stream.
6. On successful checksum validation, Message Protocol checks the dedup cache (recent nonces seen in the last few minutes).
7. If new: UI displays the message if the channel code matches the phone's joined channel; Mesh Relay Engine decrements TTL and, if TTL > 0, schedules a re-broadcast after a randomized jitter delay.

## Message Protocol

### Packet Format (fixed header, ~64 bits)

| Field | Size | Notes |
|---|---|---|
| Channel code | 17 bits | Numeric, entered/displayed as a 5-digit code (e.g. "42718") shared with the group beforehand |
| Sender ID | 16 bits | Randomly assigned on first launch; locally mapped to a nickname the first time a phone hears it (exchanged out-of-band or learned over time) |
| Message type | 4 bits | 16 slots: default presets, user-customizable preset slots, and one reserved "Custom text" type |
| Dedup nonce | 16 bits | Per-sender rolling counter; combined with Sender ID, used to recognize "already seen this exact message" |
| TTL / hop count | 3 bits | 0-7 hops remaining; initial value ~6, tuned during field testing |
| Checksum | 8 bits | CRC-8 over the rest of the packet; failed checksum = silently dropped, no partial/garbled display |

### Preset Messages

Message type alone identifies the preset — no additional payload. Default set: "I'm here", "Meet at basecamp", "Need help", "All clear", "Heading back", "Low battery", with additional customizable slots. Target transmit time (header only): **~3-4 seconds** including preamble, at a conservative design-target throughput of ~20-25 bits/sec. This throughput is a design target to be validated and tuned during bench testing (see Testing).

### Custom Messages

- Message type = reserved "Custom text" slot.
- Payload: up to **15 characters**, encoded with a compact alphabet (uppercase letters, digits, space, basic punctuation — ~40-45 symbols, 6 bits/char) rather than full Unicode/ASCII.
- Lightweight per-character parity added (~20% size overhead) so a bad hop shows as an isolated garbled character rather than dropping the whole message.
- Target transmit time: **~6-9 seconds** including header and preamble, at the same design-target throughput.

### Modulation

Multi-tone FSK in the ~18-20kHz band: several distinct frequencies encode 2-3 bits per symbol, each symbol held ~50-100ms for robustness against phone speaker/mic frequency response limits and ambient noise. A preamble chirp precedes every packet for message-start detection and noise-floor calibration.

## Mesh Relay Logic

- **Dedup cache**: each phone keeps recently-seen (Sender ID, nonce) pairs for a few minutes; already-seen messages are neither re-displayed nor re-relayed.
- **Relay decision**: on a new, checksum-valid message with TTL > 0, decrement TTL and schedule a re-broadcast after a randomized jitter delay (~300ms-3s) to avoid overlapping tones with other simultaneous relayers.
- **Listen-before-relay**: before transmitting a relay, briefly check whether the ultrasonic band is currently active and defer if so (basic collision avoidance on a shared acoustic medium).
- **Hop cap**: TTL starts around 6-8 hops (tunable), bounding spread distance, battery cost, and acoustic "noise pollution" in crowded areas.
- **Relay vs. display are independent**: any phone relays any valid message regardless of its own joined channel (so strangers' phones carry your group's messages for free); only phones on the matching channel display the message content.

## UX & Onboarding

**First launch:**
- Choose a nickname (stored locally).
- Join a channel by entering a shared 5-digit code, or generate a new one to share with the group.

**Home screen:**
- Grid of preset buttons (default set above, customizable) plus a "Custom message" option with a live 15-char counter.
- Persistent listening indicator ("Listening on channel 42718").
- Visible warning if the phone is muted/volume is low, since the tone physically cannot transmit while silenced.

**Sending:** Tap a preset or submit custom text → "Sending…" indicator for the ~3-9s transmit window.

**Receiving:** Live feed (sender nickname, message, timestamp, newest first); vibration + on-screen alert on new message (foreground only); "Need help" gets a visually distinct, higher-emphasis alert style.

**Screen management:** Wake Lock API keeps the screen from sleeping while in listening mode, since backgrounding suspends microphone access.

## Known Limitations (surfaced to users, not hidden)

- Foreground-only: app must stay open, screen on, volume up to send or receive.
- Short per-hop range (~1-5m), extended only as far as the chain of nearby app users allows.
- No delivery confirmation — fire-and-forget, like a real radio.
- Noisy environments (wind, crowds, music) degrade decode reliability.
- Not encrypted — channel code is organizational, not a security boundary.
- Continuous mic sampling + screen-on drains battery faster than idle use.

## Testing Approach

Acoustic behavior cannot be meaningfully validated in an emulator/simulator — it requires real devices, real speakers/mics, real air.

- **Unit tests** (CI-friendly, no real audio needed): packet encode/decode round-trip, checksum, dedup cache behavior, TTL/relay decision logic, compact-alphabet text encoding/decoding.
- **Bench tests** (manual, physical devices): single-hop decode success rate at varying distances (1m, 3m, 5m) and noise conditions (quiet room, TV on, outdoors with wind). Used to validate/tune the throughput and TTL design targets above.
- **Multi-device relay tests** (manual, 3+ physical devices): confirm hop relay, jitter/collision avoidance, and dedup work correctly when multiple phones simultaneously hear and relay the same message.

## Tech Stack (MVP)

- TypeScript + Vite, `vite-plugin-pwa` for manifest/service worker generation.
- No UI framework needed for MVP — vanilla DOM is sufficient for the small screen set (onboarding, home/preset grid, message feed).
- Web Audio API (`AudioContext`, `AnalyserNode`/`getUserMedia`) for the Acoustic Modem; no external audio libraries needed given the narrow, custom FSK scheme.
