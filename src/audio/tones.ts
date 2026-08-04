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
