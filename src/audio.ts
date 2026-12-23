// Short synthesized sounds. They need no audio files; the music is in music.ts. Nothing is created until
// the player turns the sound on, so the game starts silent and still works
// where audio is blocked.

export type Sound = 'p' | 'n' | 'e' | 'jump' | 'spark' | 'toss' | 'locked' | 'right' | 'wrong' | 'level' | 'click' | 'bark' | 'hook' | 'plank' | 'whistle' | 'good' | 'burst';

/** Each note: frequency, start time, length, wave, and an optional frequency to slide to. */
type Note = [number, number, number, OscillatorType, number?];

const SOUNDS: Record<Sound, Note[]> = {
  p: [[440, 0, 0.09, 'triangle'], [660, 0.05, 0.1, 'triangle']],
  n: [[330, 0, 0.12, 'triangle']],
  e: [[880, 0, 0.07, 'sine'], [1175, 0.04, 0.08, 'sine']],
  jump: [[260, 0, 0.13, 'sine', 470]],
  spark: [[720, 0, 0.16, 'sawtooth', 110], [95, 0.03, 0.14, 'square']],
  toss: [[420, 0, 0.1, 'sine', 230]],
  locked: [[170, 0, 0.09, 'square']],
  right: [[523, 0, 0.12, 'triangle'], [659, 0.1, 0.12, 'triangle'], [784, 0.2, 0.12, 'triangle'], [1047, 0.3, 0.28, 'triangle']],
  wrong: [[300, 0, 0.16, 'triangle', 240], [220, 0.16, 0.26, 'triangle', 165]],
  level: [[392, 0, 0.1, 'square'], [523, 0.1, 0.1, 'square'], [659, 0.2, 0.1, 'square'], [1047, 0.3, 0.35, 'square']],
  bark: [[330, 0, 0.09, 'sawtooth', 170], [250, 0.02, 0.08, 'square', 120], [360, 0.17, 0.1, 'sawtooth', 160], [270, 0.19, 0.09, 'square', 110]],
  hook: [[190, 0, 0.12, 'square', 520]],
  plank: [[210, 0, 0.05, 'square', 130], [140, 0.05, 0.07, 'triangle']],
  whistle: [[740, 0, 0.16, 'square'], [932, 0, 0.16, 'square'], [740, 0.22, 0.3, 'square'], [932, 0.22, 0.3, 'square']],
  good: [[523, 0, 0.09, 'triangle'], [784, 0.05, 0.12, 'triangle']],
  burst: [[140, 0, 0.18, 'sawtooth', 50], [900, 0, 0.12, 'sine', 300]],
  click: [[600, 0, 0.04, 'sine']],
};

/** Which parts of the game may be heard. */
const heard = { effects: false, music: false };

/** iPhone: play through the silent switch only while the player has turned some sound on. */
export function ownSound(part: keyof typeof heard, on: boolean): void {
  heard[part] = on;
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = heard.effects || heard.music ? 'playback' : 'ambient';
}

export class Sfx {
  private ctx: AudioContext | null = null;
  on = false;

  /** Call from a click or key press, so the browser lets the sound start. */
  set(on: boolean): void {
    this.on = on;
    try {
      ownSound('effects', on);
      if (on && !this.ctx) this.ctx = new AudioContext();
      if (on) void this.ctx?.resume().catch(() => {});
      else void this.ctx?.suspend().catch(() => {});
    } catch {
      this.ctx = null; // no sound; the game goes on
    }
  }

  /** `wait` holds the sound back by some seconds, to follow another one. `pitch` 2 is an octave higher. */
  play(name: Sound, wait = 0, pitch = 1): void {
    const ctx = this.ctx;
    if (!this.on || !ctx || ctx.state !== 'running') return;
    for (const [freq, at, len, type, to] of SOUNDS[name]) {
      const t = ctx.currentTime + wait + at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * pitch, t);
      if (to) osc.frequency.exponentialRampToValueAtTime(to * pitch, t + len);
      const peak = type === 'square' || type === 'sawtooth' ? 0.045 : 0.12;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + len + 0.02);
    }
  }
}
