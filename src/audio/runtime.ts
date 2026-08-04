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
