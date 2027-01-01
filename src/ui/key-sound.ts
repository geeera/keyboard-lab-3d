import type { SwitchType } from '../model/build';

/** Synthesises the sound of a switch, so the page ships no audio files. */
export class KeySound {
  private context: AudioContext | null = null;
  private noise: AudioBuffer | null = null;

  /** Must be called from a user gesture, because browsers keep audio locked until then. */
  play({ pitch, hasClick }: SwitchType): void {
    this.context ??= new AudioContext();
    const { context } = this;
    this.noise ??= this.createNoise(context);
    this.burst(context, this.noise, pitch * (0.92 + Math.random() * 0.16), 0.05, 0.5);
    if (hasClick) this.burst(context, this.noise, 5200, 0.014, 0.6);
  }

  private burst(context: AudioContext, noise: AudioBuffer, frequency: number, duration: number, volume: number): void {
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency, Q: 1.6 });
    const gain = new GainNode(context, { gain: volume });
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(0, Math.random() * 0.1, duration);
  }

  private createNoise(context: AudioContext): AudioBuffer {
    const buffer = context.createBuffer(1, context.sampleRate * 0.2, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    return buffer;
  }
}
