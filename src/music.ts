// Background music: one looping track at a time, off until the player turns it
// on. Tracks are fetched when first needed, so a visit without music loads none.
// They were generated with Google Gemini and cut into loops; see LICENSE-CONTENT.md.

import { ownSound } from './audio.ts';
import type { WorldId } from './registry.ts';
import atom from './assets/music/atom.mp3';
import boss from './assets/music/boss.mp3';
import ending from './assets/music/ending.mp3';
import final from './assets/music/final.mp3';
import forest from './assets/music/forest.mp3';
import harbor from './assets/music/harbor.mp3';
import heights from './assets/music/heights.mp3';
import map from './assets/music/map.mp3';
import mines from './assets/music/mines.mp3';
import ridge from './assets/music/ridge.mp3';
import solutions from './assets/music/solutions.mp3';
import spark from './assets/music/spark.mp3';
import volcano from './assets/music/volcano.mp3';

export type Track = WorldId | 'map' | 'boss' | 'final' | 'ending';

/** The file, and where its loop starts and ends in seconds. The ending plays once. */
export const TRACKS: Record<Track, { url: string; loop?: readonly [number, number] }> = {
  map: { url: map, loop: [16.607, 57.853] },
  atom: { url: atom, loop: [32.885, 69.457] },
  heights: { url: heights, loop: [8.415, 72.416] },
  harbor: { url: harbor, loop: [4.828, 58.162] },
  ridge: { url: ridge, loop: [12.198, 47.107] },
  forest: { url: forest, loop: [2.046, 50.046] },
  spark: { url: spark, loop: [14.895, 46.895] },
  mines: { url: mines, loop: [5.342, 36.306] },
  solutions: { url: solutions, loop: [5.167, 62.31] },
  volcano: { url: volcano, loop: [3.146, 50.205] },
  boss: { url: boss, loop: [0.176, 55.033] },
  final: { url: final, loop: [23.736, 74.936] },
  ending: { url: ending },
};

/** Quiet enough that every sound effect is heard over it. */
const VOLUME = 0.16;
const FADE = 0.4;

/** The bytes of a track. The one-file copy of the game holds them as data URLs, which some pages may not fetch. */
async function bytes(url: string): Promise<ArrayBuffer> {
  const data = /^data:[^,]*;base64,/.exec(url);
  if (data) return Uint8Array.from(atob(url.slice(data[0].length)), (c) => c.charCodeAt(0)).buffer;
  const got = await fetch(url);
  if (!got.ok) throw new Error(`${got.status} ${url}`);
  return got.arrayBuffer();
}

export class Music {
  private ctx: AudioContext | null = null;
  private on = false;
  /** The track the game asks for, whether or not music is on. */
  private wanted: Track | null = null;
  private playing: { track: Track; source: AudioBufferSourceNode; gain: GainNode } | null = null;

  /** What can be heard now, for the browser check. */
  get now(): Track | null {
    return this.on && this.ctx?.state === 'running' ? this.playing?.track ?? null : null;
  }

  /** Call from a click or key press, so the browser lets the music start. */
  set(on: boolean): void {
    this.on = on;
    ownSound('music', on);
    try {
      if (on && !this.ctx) this.ctx = new AudioContext();
    } catch {
      return; // no music; the game goes on
    }
    this.hush(document.hidden);
    if (on) void this.start();
  }

  /** Change the track. Asking for the one that is playing lets it play on. */
  play(track: Track): void {
    if (track === this.wanted) return;
    this.wanted = track;
    if (this.on) void this.start();
  }

  /** Hold the music while the page is out of sight. */
  hush(hidden: boolean): void {
    const { ctx } = this;
    if (ctx) void (this.on && !hidden ? ctx.resume() : ctx.suspend()).catch(() => {});
  }

  private async start(): Promise<void> {
    const { ctx, wanted: track } = this;
    if (!ctx || !track || this.playing?.track === track) return;
    this.stop();
    const { url, loop } = TRACKS[track];
    let buffer: AudioBuffer;
    try {
      buffer = await ctx.decodeAudioData(await bytes(url));
    } catch {
      return; // offline and never heard before, or a format this browser cannot play
    }
    // The player may have moved on, or turned the music off, while it loaded.
    if (!this.on || this.wanted !== track || this.playing) return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    if (loop) {
      source.loop = true;
      [source.loopStart, source.loopEnd] = loop;
    }
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + FADE);
    source.connect(gain).connect(ctx.destination);
    source.start();
    this.playing = { track, source, gain };
  }

  private stop(): void {
    const { ctx, playing } = this;
    this.playing = null;
    if (!ctx || !playing) return;
    const { source, gain } = playing;
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + FADE);
    source.stop(t + FADE);
  }
}
