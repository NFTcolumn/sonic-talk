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
