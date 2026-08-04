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
