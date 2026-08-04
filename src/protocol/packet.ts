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
