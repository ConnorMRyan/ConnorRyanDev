import type { Heard, SoundName } from './engine.ts';

/** Each sound is a few notes that slide from one pitch to another, in hertz and milliseconds, mixed with some hiss. */
const RECIPES: Record<SoundName, { notes: [from: number, to: number, ms: number][]; hiss: number; gain: number }> = {
  pistol: { notes: [[420, 70, 160]], hiss: 0.7, gain: 0.5 },
  shotgun: { notes: [[190, 35, 380]], hiss: 0.8, gain: 0.8 },
  reload: { notes: [[900, 500, 50], [0, 0, 180], [600, 1100, 70]], hiss: 0.5, gain: 0.25 },
  step: { notes: [[90, 45, 80]], hiss: 0.4, gain: 0.16 },
  growl: { notes: [[85, 60, 260], [70, 42, 380]], hiss: 0.25, gain: 0.55 },
  spit: { notes: [[260, 620, 220]], hiss: 0.5, gain: 0.45 },
  hit: { notes: [[240, 130, 90]], hiss: 0.3, gain: 0.4 },
  death: { notes: [[300, 40, 480]], hiss: 0.35, gain: 0.6 },
  hurt: { notes: [[170, 80, 180]], hiss: 0.3, gain: 0.5 },
  pickup: { notes: [[520, 520, 70], [780, 780, 130]], hiss: 0, gain: 0.25 },
  clear: { notes: [[392, 392, 120], [523, 523, 120], [659, 659, 120], [784, 784, 320]], hiss: 0, gain: 0.3 },
  dead: { notes: [[300, 280, 260], [220, 200, 260], [150, 50, 800]], hiss: 0.1, gain: 0.5 },
};

/** Works out a sound one sample at a time, each from -1 to 1. */
export function synthesize(name: SoundName, rate: number): Float32Array<ArrayBuffer> {
  const { notes, hiss, gain } = RECIPES[name];
  const out: number[] = [];
  let phase = 0;
  for (const [from, to, ms] of notes) {
    const length = Math.round((rate * ms) / 1000);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      phase += (from + (to - from) * t) / rate;
      const buzz = from === 0 ? 0 : (phase % 1) * 2 - 1;
      const noise = from === 0 ? 0 : Math.random() * 2 - 1;
      out.push((buzz * (1 - hiss) + noise * hiss) * (1 - t) ** 2 * gain);
    }
  }
  return Float32Array.from(out);
}

/** Plays what the game heard. Browsers only allow sound after a click, so make one when play starts. */
export class Speaker {
  private readonly context = new AudioContext();
  private readonly buffers = new Map<SoundName, AudioBuffer>();

  wake() {
    void this.context.resume().catch(() => {});
  }

  play(heard: Heard[]) {
    for (const { name, pan, gain } of heard) {
      const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer(name) });
      source
        .connect(new GainNode(this.context, { gain: gain * 0.5 }))
        .connect(new StereoPannerNode(this.context, { pan: pan * 0.8 }))
        .connect(this.context.destination);
      source.start();
    }
  }

  close() {
    void this.context.close();
  }

  private buffer(name: SoundName): AudioBuffer {
    let buffer = this.buffers.get(name);
    if (!buffer) {
      const samples = synthesize(name, this.context.sampleRate);
      buffer = this.context.createBuffer(1, samples.length, this.context.sampleRate);
      buffer.copyToChannel(samples, 0);
      this.buffers.set(name, buffer);
    }
    return buffer;
  }
}
