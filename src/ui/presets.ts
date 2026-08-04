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
