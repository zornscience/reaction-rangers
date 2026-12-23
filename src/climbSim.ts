// The climb: every orbital above the noble gas core is a ledge, and height is
// energy. Mr. Zorn jumps up to a ledge and places an arrow there. A wrong arrow
// drops back out. Runs in fixed 1/60 s steps and knows nothing about the page.

import { atom, checkPlace, climbFor, type PlaceMistake, type Spin, type Sub, type Target } from './electrons.ts';
import { DT } from './loop.ts';
import { FLOOR, PLAYER, clamp, type SimInput } from './sim.ts';

/** Height of an orbital's box. Its top is the ledge. */
export const BOX_H = 26;
/** Slower than on the street, because a ledge is only a few steps wide. */
const SPEED = 140;
/** A jump a little late off an edge, or a little early before landing, still counts. */
const GRACE = 0.1;
/** Seconds a wrong arrow stays in its box before it drops. */
const HANG = 0.35;
/** Height of each sublevel's ledge, as a part of the climb, lowest first. 3d is only just above 4s. */
const RISE: Partial<Record<Sub, readonly [number, number, number]>> = { '1s': [0.32, 0.7, 1], '3s': [0.32, 0.64, 1], '4s': [0.38, 0.6, 1] };
const STEP = 0.4;

export interface Ledge {
  sub: Sub;
  /** The middle and the top of the box. */
  x: number;
  y: number;
  w: number;
}

export type ClimbEvent =
  | { kind: 'jump' }
  | { kind: 'land' }
  | { kind: 'placed'; x: number; y: number }
  /** Not a mistake: he is not standing on an orbital, it is full, or the first arrow points down. */
  | { kind: 'nudge'; why: 'street' | 'full' | 'first'; x: number; y: number }
  | { kind: 'wrong'; why: PlaceMistake; x: number; y: number }
  | { kind: 'built' };

export class ClimbSim {
  readonly mode = 'orbitals';
  w: number;
  h: number;
  x: number;
  y = 0;
  vy = 0;
  facing: -1 | 1 = 1;
  running = false;
  /** The ledge under his feet, 'street', or null in the air. */
  on: number | 'street' | null = 'street';
  ledges: Ledge[] = [];
  /** Electrons in each orbital. */
  slots: number[] = [];
  /** Electrons that still need a place. */
  left = 0;
  /** A wrong arrow, first in its box and then on its way down. */
  dropping: { x: number; y: number; vy: number; spin: Spin; slot: number; hang: number } | null = null;
  gremlinX: number;
  sinceDrop = 9;
  /** The atom is complete and play stands still. */
  halt = false;
  started = false;
  ticks = 0;
  events: ClimbEvent[] = [];

  private rng: () => number;
  private subs: Sub[] = [];
  private aimX: number;
  private early = 0;
  private late = 0;

  constructor(target: Target, w: number, h: number, rng: () => number) {
    this.w = w;
    this.h = h;
    this.rng = rng;
    this.x = w / 2 - PLAYER.w / 2;
    this.gremlinX = this.aimX = w * 0.75;
    this.setTarget(target);
  }

  get floorY(): number {
    return this.h - FLOOR;
  }

  /** How far the highest ledge is above the street, with room for his head over it. */
  private get climb(): number {
    return Math.min(220, this.floorY - 62);
  }

  setTarget(t: Target): void {
    const { z } = atom(t.atoms[0]!);
    this.subs = climbFor(z);
    this.left = z - t.core;
    this.dropping = null;
    this.halt = false;
    this.started = false;
    this.place();
    this.slots = this.ledges.map(() => 0);
    this.x = this.ledges[0]!.x - PLAYER.w / 2;
    this.y = this.floorY - PLAYER.h;
    this.vy = 0;
    this.on = 'street';
  }

  /** The s orbitals stand on the left. The p and d orbitals share the right side. */
  private place(): void {
    const box = this.w > 400 ? 44 : 36;
    const gap = this.w > 400 ? 44 : 32;
    const count = (s: Sub): number => ({ s: 1, p: 3, d: 5 })[s[1] as 's' | 'p' | 'd'];
    const most = Math.max(...this.subs.map((s) => (s[1] === 's' ? 0 : count(s))));
    const pitch = box + 2;
    const start = Math.round((this.w - box - gap - most * pitch + 2) / 2);
    const rise = RISE[this.subs[0]!]!;
    this.ledges = this.subs.flatMap((sub, k) => {
      const y = Math.round(this.floorY - this.climb * rise[k]!);
      if (sub[1] === 's') return [{ sub, x: start + box / 2, y, w: box }];
      const n = count(sub);
      const from = start + box + gap + ((most - n) * pitch) / 2;
      return Array.from({ length: n }, (_, i) => ({ sub, x: from + i * pitch + box / 2, y, w: box }));
    });
  }

  resize(w: number, h: number): void {
    const scale = w / this.w;
    this.w = w;
    this.h = h;
    this.place();
    this.gremlinX *= scale;
    this.aimX *= scale;
    this.dropping = null;
    this.vy = 0;
    // Back onto the same ledge, or down on the street.
    if (typeof this.on === 'number') {
      const { x, y } = this.ledges[this.on]!;
      this.x = x - PLAYER.w / 2;
      this.y = y - PLAYER.h;
    } else {
      this.on = 'street';
      this.x = clamp(this.x * scale, 0, w - PLAYER.w);
      this.y = this.floorY - PLAYER.h;
    }
  }

  /** Where the next electron can go, and which way it points. */
  get next(): { sub: Sub; slot: number; spin: Spin } {
    const subs = this.ledges.map((l) => l.sub);
    for (const spin of ['up', 'down'] as const) {
      const slot = subs.findIndex((_, i) => checkPlace(subs, this.slots, i, spin) === 'ok');
      if (slot >= 0) return { sub: subs[slot]!, slot, spin };
    }
    throw new Error('Every orbital is full.');
  }

  /** Place the next electron where he stands. */
  put(spin: Spin): void {
    if (this.halt || (this.dropping && this.dropping.hang > 0)) return;
    const { on } = this;
    if (typeof on !== 'number') {
      // In the air a press does nothing, so a hurried one is never a mistake.
      if (on === 'street') this.events.push({ kind: 'nudge', why: 'street', x: this.x + PLAYER.w / 2, y: this.y });
      return;
    }
    this.started = true;
    const ledge = this.ledges[on]!;
    const at = { x: ledge.x, y: this.y };
    const result = checkPlace(this.ledges.map((l) => l.sub), this.slots, on, spin);
    if (result === 'ok') {
      this.slots[on]! += 1;
      this.left -= 1;
      this.events.push({ kind: 'placed', ...at });
      if (this.left === 0) {
        this.halt = true;
        this.events.push({ kind: 'built' });
      }
    } else if (result === 'full' || result === 'first') this.events.push({ kind: 'nudge', why: result, ...at });
    else {
      this.dropping = { x: ledge.x, y: ledge.y + BOX_H / 2, vy: 0, spin, slot: on, hang: HANG };
      this.sinceDrop = 0;
      this.events.push({ kind: 'wrong', why: result, ...at });
    }
  }

  /** Go down through a ledge. */
  drop(): void {
    if (typeof this.on !== 'number') return;
    this.on = null;
    this.late = 0;
    this.y += 2;
    this.vy = 60;
  }

  step(input: SimInput): void {
    if (this.halt) return;
    if (!this.started) {
      if (input.dir === 0 && !input.jumpPressed) return;
      this.started = true;
    }
    this.ticks += 1;
    this.sinceDrop += DT;
    this.move(input);
    this.moveGremlin();
    const d = this.dropping;
    if (d) {
      if (d.hang > 0) d.hang -= DT;
      else {
        d.vy += PLAYER.gravity * DT;
        d.y += d.vy * DT;
        if (d.y > this.floorY) this.dropping = null;
      }
    }
  }

  private move(input: SimInput): void {
    this.running = input.dir !== 0;
    if (input.dir !== 0) this.facing = input.dir;
    this.x = clamp(this.x + input.dir * SPEED * DT, 0, this.w - PLAYER.w);
    this.early = input.jumpPressed ? GRACE : Math.max(0, this.early - DT);
    const me = this.x + PLAYER.w / 2;
    if (typeof this.on === 'number') this.on = this.under(me, this.ledges[this.on]!.y);
    this.late = this.on !== null ? GRACE : Math.max(0, this.late - DT);
    if (this.early > 0 && this.late > 0) {
      // Every jump goes the full height, so a quick tap on a phone is enough.
      this.vy = -Math.sqrt(2 * PLAYER.gravity * (this.climb * STEP + 16));
      this.on = null;
      this.early = this.late = 0;
      this.events.push({ kind: 'jump' });
    }
    if (this.on !== null) return;
    const foot = this.y + PLAYER.h;
    this.vy += PLAYER.gravity * DT;
    this.y += this.vy * DT;
    if (this.vy <= 0) return;
    const now = this.y + PLAYER.h;
    // Ledges hold from above only. The highest one crossed in this step catches him.
    const top = Math.min(...this.ledges.filter((l) => foot <= l.y && now >= l.y && this.under(me, l.y) !== null).map((l) => l.y), this.floorY);
    if (now < top) return;
    this.on = top === this.floorY ? 'street' : this.under(me, top);
    this.y = top - PLAYER.h;
    this.vy = 0;
    this.events.push({ kind: 'land' });
  }

  /** The ledge at height `y` that is under a point: the nearest one, with a few pixels to spare at the ends. */
  private under(x: number, y: number): number | null {
    let best: number | null = null;
    this.ledges.forEach((l, i) => {
      const far = Math.abs(l.x - x);
      if (l.y === y && far <= l.w / 2 + 6 && (best === null || far < Math.abs(this.ledges[best]!.x - x))) best = i;
    });
    return best;
  }

  private moveGremlin(): void {
    const gap = this.aimX - this.gremlinX;
    const move = 40 * DT;
    if (Math.abs(gap) > move) this.gremlinX += Math.sign(gap) * move;
    else this.aimX = 28 + this.rng() * (this.w - 56);
  }
}
