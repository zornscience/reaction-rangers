// Short sounds: most are synthesized, and six are recordings by Kenney (kenney.nl, CC0).
// The music is in music.ts. Nothing is created until
// the player turns the sound on, so the game starts silent and still works
// where audio is blocked.

import card from './assets/sfx/card.mp3?inline';
import clear from './assets/sfx/clear.mp3?inline';
import heart from './assets/sfx/heart.mp3?inline';
import lost from './assets/sfx/lost.mp3?inline';
import tick from './assets/sfx/tick.mp3?inline';
import won from './assets/sfx/won.mp3?inline';

/** The recordings, about 30 kB in all. They are part of the script, so they are there offline and in the one-file copy. */
const FILES = { card, clear, heart, lost, tick, won };
type Recorded = keyof typeof FILES;
/** They were set to one loudness. This brings them level with the synthesized sounds. */
const FILE_VOLUME = 0.45;

type Synth = 'p' | 'n' | 'e' | 'jump' | 'spark' | 'toss' | 'locked' | 'right' | 'wrong' | 'level' | 'click' | 'bark' | 'hook' | 'plank' | 'whistle' | 'good' | 'burst';

/** Each note: frequency, start time, length, wave, and an optional frequency to slide to. */
type Note = [number, number, number, OscillatorType, number?];

export type Sound = Synth | Recorded;

const SOUNDS: Record<Synth, Note[]> = {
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

/** Seconds after a right answer until the card's chime, and then Louie. */
export const CARD_WAIT = 0.58;
export const BARK_WAIT = 1.1;
/** A gold card rings two half steps higher. */
export const GOLD_PITCH = 2 ** (2 / 12);

/** The bytes of a file held as a data URL. */
export const unpack = (url: string): ArrayBuffer => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer;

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
  private readonly buffers = new Map<Sound, AudioBuffer>();
  on = false;

  /** Call from a click or key press, so the browser lets the sound start. */
  set(on: boolean): void {
    this.on = on;
    try {
      ownSound('effects', on);
      if (on && !this.ctx) {
        this.ctx = new AudioContext();
        this.load(this.ctx);
      }
      if (on) void this.ctx?.resume().catch(() => {});
      else void this.ctx?.suspend().catch(() => {});
    } catch {
      this.ctx = null; // no sound; the game goes on
    }
  }

  private load(ctx: AudioContext): void {
    for (const [name, url] of Object.entries(FILES) as [Recorded, string][]) {
      ctx.decodeAudioData(unpack(url)).then((b) => this.buffers.set(name, b), () => {});
    }
  }

  /** How many recordings are ready, for the browser check. */
  get ready(): number {
    return this.buffers.size;
  }

  /** `wait` holds the sound back by some seconds, to follow another one. `pitch` 2 is an octave higher. */
  play(name: Sound, wait = 0, pitch = 1): void {
    const ctx = this.ctx;
    if (!this.on || !ctx || ctx.state !== 'running') return;
    const buffer = this.buffers.get(name);
    if (buffer) {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = pitch;
      gain.gain.value = FILE_VOLUME;
      source.connect(gain).connect(ctx.destination);
      source.start(ctx.currentTime + wait);
      return;
    }
    if (name in FILES) {
      if (name === 'heart') this.play('wrong', wait, pitch); // not decoded: the mistake is still heard
      return;
    }
    for (const [freq, at, len, type, to] of SOUNDS[name as Synth]) {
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
