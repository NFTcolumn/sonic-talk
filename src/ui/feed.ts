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
