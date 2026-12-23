// The arena: Mr. Zorn, the falling particles, the sparks and the Gremlin's
// position. Runs in fixed 1/60 s steps with its own random numbers, and knows
// nothing about the page, so a test can play it.

import { isBuilt, solve, type Counts, type Particle, type Stage, type Target } from './chem.ts';
import { DT } from './loop.ts';

export interface SimInput {
  dir: -1 | 0 | 1;
  jumpHeld: boolean;
  jumpPressed: boolean;
}

export const PLAYER = { w: 20, h: 58, speed: 175, jump: 335, gravity: 900 };
export const FLOOR = 24; // thickness of the floor strip
const GREMLIN_Y = 30;
/** The clearing pad: its width, how far its middle is from the wall, and the spare seconds on top of the run. */
export const PAD_W = 40;
export const PAD_X = 34;
/** The first overload of a stage leaves time to read what is happening. Later ones are a real race. */
export const REACT_SECONDS = [2.5, 1.4] as const;
const SPARK = { w: 14, h: 14, fall: 130, roll: 90 };
const HURT_SECONDS = 0.35;
const SAFE_SECONDS = 1.3;
export const BUNDLES = [10, 5, 2, 1] as const;

export interface Drop {
  id: number;
  type: Particle;
  n: number;
  x: number;
  y: number;
  vy: number;
  /** Set once a locked nucleus has knocked it away. */
  bounced?: number;
}

export interface Spark {
  id: number;
  x: number;
  y: number;
  /** 0 while it falls, then the way it rolls. */
  dir: -1 | 0 | 1;
}

export type SimEvent =
  | { kind: 'catch'; type: Particle; n: number; x: number; y: number }
  | { kind: 'locked'; type: Particle; x: number; y: number }
  | { kind: 'spark'; lost: boolean; x: number; y: number }
  | { kind: 'drop' }
  /** The atom matches the target. */
  | { kind: 'built' }
  /** A catch took one particle past its target: the overload begins. */
  | { kind: 'over'; type: Particle }
  /** Mr. Zorn reached the pad in time: the counters went back to the start and play goes on. */
  | { kind: 'cleared'; type: Particle }
  /** Time ran out before the pad. */
  | { kind: 'late'; type: Particle }
  | { kind: 'jump' };

export const dropRadius = (d: Pick<Drop, 'type' | 'n'>): number => (d.type === 'e' ? 8 : 10) + (d.n > 1 ? 3 : 0);

export class Sim {
  w: number;
  h: number;
  x: number;
  y: number;
  vy = 0;
  facing: -1 | 1 = 1;
  running = false;
  onFloor = true;
  hurt = 0;
  safe = 0;
  drops: Drop[] = [];
  sparks: Spark[] = [];
  gremlinX: number;
  /** Seconds since the Gremlin last let something go, for its throwing pose. */
  sinceDrop = 9;
  counts: Counts = { p: 0, n: 0, e: 0 };
  /** Nothing falls and no time counts until the player first moves. */
  started = false;
  /** Play stands still: the atom is right, or an overload ran out of time. */
  halt: 'built' | 'late' | null = null;
  /** Too many of one particle. Nothing falls until Mr. Zorn reaches the pad at `x` or `left` seconds are gone. */
  overload: { type: Particle; x: number; left: number; total: number } | null = null;
  ticks = 0;
  events: SimEvent[] = [];

  private stage: Stage;
  private target: Target;
  private rng: () => number;
  private speed: number;
  private nextX: number;
  private lastX: number;
  private dropIn = 0.5;
  private sparkIn = 0;
  private ids = 0;
  private overloads = 0;
  /** Drops since each particle last appeared, so none stays away for long. */
  private dry: Counts = { p: 0, n: 0, e: 0 };

  constructor(stage: Stage, target: Target, w: number, h: number, rng: () => number, speed = 1) {
    this.stage = stage;
    this.target = target;
    this.w = w;
    this.h = h;
    this.rng = rng;
    this.speed = speed;
    this.x = w / 2 - PLAYER.w / 2;
    this.y = this.floorY - PLAYER.h;
    this.gremlinX = this.nextX = this.lastX = w / 2;
    this.setTarget(target);
  }

  get floorY(): number {
    return this.h - FLOOR;
  }

  /** Begin a target: a clear arena, planning time, and the starting atom. */
  setTarget(target: Target): void {
    this.target = target;
    this.dry = { p: 0, n: 0, e: 0 };
    this.restart();
  }

  /** Clear the arena and go back to the atom this target starts from. */
  restart(): void {
    this.counts = this.stage.startNeutral ? solve({ ...this.target, charge: 0 }) : { p: 0, n: 0, e: 0 };
    this.halt = null;
    this.overload = null;
    this.drops = [];
    this.sparks = [];
    this.started = false;
    this.dropIn = 0.4;
    this.sparkIn = this.stage.spark * 0.8;
  }

  get locked(): boolean {
    return this.stage.startNeutral === true;
  }

  resize(w: number, h: number): void {
    const footGap = this.floorY - (this.y + PLAYER.h);
    const scale = w / this.w;
    this.w = w;
    this.h = h;
    this.x = clamp(this.x * scale, 0, w - PLAYER.w);
    this.y = this.floorY - PLAYER.h - footGap;
    this.gremlinX *= scale;
    this.nextX *= scale;
    this.lastX *= scale;
    if (this.overload) this.overload.x *= scale;
    for (const d of this.drops) d.x *= scale;
    for (const s of this.sparks) {
      s.x *= scale;
      if (s.dir !== 0) s.y = this.floorY - SPARK.h / 2;
    }
  }

  /** Let one electron go in the ion stage. Elsewhere there is never an extra particle to remove. */
  toss(type: Particle): boolean {
    if (this.halt || this.overload || !this.locked || type !== 'e' || this.counts.e <= 0) return false;
    this.counts.e -= 1;
    this.settle();
    return true;
  }

  private isOver(d: { type: Particle; n: number }): boolean {
    return this.counts[d.type] + d.n > solve(this.target)[d.type];
  }

  /** Stop play when the atom is right. Start an overload when this catch took a particle past its target. */
  private settle(caught?: Particle): void {
    if (caught && this.counts[caught] > solve(this.target)[caught]) {
      // The pad lights up on the far side: time to run there, and some to react.
      const me = this.x + PLAYER.w / 2;
      const x = me < this.w / 2 ? this.w - PAD_X : PAD_X;
      const total = (Math.abs(x - me) / PLAYER.speed + REACT_SECONDS[this.overloads === 0 ? 0 : 1]) / this.speed;
      this.overloads += 1;
      this.overload = { type: caught, x, left: total, total };
      this.events.push({ kind: 'over', type: caught });
    } else if (isBuilt(this.target, this.counts)) {
      this.halt = 'built';
      this.events.push({ kind: 'built' });
    }
  }

  step(input: SimInput): void {
    if (this.halt) return;
    if (!this.started) {
      if (input.dir === 0 && !input.jumpPressed) return;
      this.started = true;
    }
    this.ticks += 1;
    this.sinceDrop += DT;
    this.movePlayer(input);
    if (this.overload) return this.runToPad(this.overload);
    this.moveGremlin();
    this.moveDrops();
    if (this.overload) this.drops = this.sparks = [];
    else if (!this.halt) this.moveSparks();
  }

  private runToPad(o: NonNullable<Sim['overload']>): void {
    o.left -= DT;
    if (Math.abs(this.x + PLAYER.w / 2 - o.x) < PAD_W / 2 && this.onFloor) {
      this.restart();
      this.started = true; // the counters are back at the start, and play goes on at once
      this.events.push({ kind: 'cleared', type: o.type });
    } else if (o.left <= 0) {
      this.halt = 'late';
      this.events.push({ kind: 'late', type: o.type });
    }
  }

  private movePlayer(input: SimInput): void {
    this.hurt = Math.max(0, this.hurt - DT);
    this.safe = Math.max(0, this.safe - DT);
    const dir = this.hurt > 0 ? 0 : input.dir;
    this.running = dir !== 0;
    if (dir !== 0) this.facing = dir;
    this.x = clamp(this.x + dir * PLAYER.speed * DT, 0, this.w - PLAYER.w);
    if (input.jumpPressed && this.onFloor && this.hurt === 0) {
      this.vy = -PLAYER.jump;
      this.onFloor = false;
      this.events.push({ kind: 'jump' });
    }
    if (!this.onFloor) {
      // Letting go early makes a shorter hop.
      if (!input.jumpHeld && this.vy < -140) this.vy = -140;
      this.vy += PLAYER.gravity * DT;
      this.y += this.vy * DT;
      if (this.y >= this.floorY - PLAYER.h) {
        this.y = this.floorY - PLAYER.h;
        this.vy = 0;
        this.onFloor = true;
      }
    }
  }

  private moveGremlin(): void {
    const every = this.stage.every / this.speed;
    this.dropIn -= DT;
    const t = clamp(1 - this.dropIn / every, 0, 1);
    this.gremlinX = this.lastX + (this.nextX - this.lastX) * t * t * (3 - 2 * t);
    if (this.dropIn <= 0) {
      this.gremlinX = this.nextX;
      this.release();
      this.lastX = this.nextX;
      this.nextX = this.pickX();
      this.dropIn += every;
    }
    if (this.stage.spark > 0) {
      this.sparkIn -= DT;
      if (this.sparkIn <= 0) {
        this.sparks.push({ id: ++this.ids, x: this.gremlinX, y: GREMLIN_Y + 14, dir: 0 });
        this.sparkIn += this.stage.spark / this.speed;
      }
    }
  }

  private pickX(): number {
    // Far enough to be a new place, near enough to reach before it lands.
    const reach = Math.min(170, this.w * 0.45);
    const side = this.rng() < 0.5 ? -1 : 1;
    const next = this.lastX + side * (36 + this.rng() * (reach - 36));
    const lo = 20;
    const hi = this.w - 20;
    return next < lo ? lo + (lo - next) * 0.6 : next > hi ? hi - (next - hi) * 0.6 : next;
  }

  private release(): void {
    const { type, n } = this.pickDrop();
    this.sinceDrop = 0;
    this.drops.push({ id: ++this.ids, type, n, x: this.gremlinX, y: GREMLIN_Y + 16, vy: this.stage.fall * this.speed });
    this.events.push({ kind: 'drop' });
  }

  /**
   * About half the drops are useful now and the rest are random, so what
   * falls never tells the player what is missing.
   */
  private pickDrop(): { type: Particle; n: number } {
    const goal = solve(this.target);
    const kinds = ['p', 'n', 'e'] as const;
    const missing = kinds.filter((k) => goal[k] > this.counts[k]);
    const starved = missing.find((k) => this.dry[k] >= 4);
    const type = starved ?? (missing.length > 0 && this.rng() < 0.5 ? pick(missing, this.rng) : pick(kinds, this.rng));
    for (const k of kinds) this.dry[k] = k === type ? 0 : this.dry[k] + 1;
    if (this.locked) return { type, n: 1 }; // ions change by a few electrons, one at a time
    const left = goal[type] - this.counts[type];
    // Bundle sizes come from the size of the atom, trimmed to fit when it is a useful drop.
    const sizes = BUNDLES.filter((b) => b <= Math.max(1, goal[type]));
    const useful = left > 0 ? sizes.filter((b) => b <= left) : sizes;
    const n = this.rng() < 0.65 ? useful[0]! : pick(left > 0 && this.rng() < 0.6 ? useful : sizes, this.rng);
    return { type, n };
  }

  private moveDrops(): void {
    const keep: Drop[] = [];
    for (const d of this.drops) {
      if (d.bounced !== undefined) {
        d.vy += 500 * DT;
        d.x += d.bounced * DT;
        d.y += d.vy * DT;
        if (d.y < this.floorY) keep.push(d);
        continue;
      }
      d.y += d.vy * DT;
      const r = dropRadius(d);
      // A spark costs an electron, not the atom: right after one, a drop that would be too many passes by.
      const spared = this.safe > 0 && this.isOver(d);
      if (this.hurt === 0 && !this.halt && !this.overload && !spared && this.touches(d.x, d.y, r - 2)) {
        if (this.locked && d.type !== 'e') {
          d.bounced = (d.x < this.x + PLAYER.w / 2 ? -1 : 1) * 90;
          d.vy = -130;
          keep.push(d);
          this.events.push({ kind: 'locked', type: d.type, x: d.x, y: d.y });
        } else {
          this.counts[d.type] += d.n;
          this.events.push({ kind: 'catch', type: d.type, n: d.n, x: d.x, y: d.y });
          this.settle(d.type);
        }
        continue;
      }
      if (d.y + r < this.floorY) keep.push(d);
    }
    this.drops = keep;
  }

  private moveSparks(): void {
    const keep: Spark[] = [];
    for (const s of this.sparks) {
      if (s.dir === 0) {
        s.y += SPARK.fall * this.speed * DT;
        if (s.y >= this.floorY - SPARK.h / 2) {
          s.y = this.floorY - SPARK.h / 2;
          s.dir = this.x + PLAYER.w / 2 < s.x ? -1 : 1;
        }
      } else s.x += s.dir * SPARK.roll * this.speed * DT;
      if (this.safe === 0 && !this.halt && this.touches(s.x, s.y, SPARK.w / 2 - 2)) {
        const lost = this.counts.e > 0;
        if (lost) this.counts.e -= 1;
        this.hurt = this.locked ? 0.12 : HURT_SECONDS;
        this.safe = this.locked ? 0.6 : SAFE_SECONDS;
        this.events.push({ kind: 'spark', lost, x: s.x, y: s.y });
        if (lost) this.settle();
        continue;
      }
      if (s.x > -12 && s.x < this.w + 12) keep.push(s);
    }
    this.sparks = keep;
  }

  /** Does a circle touch Mr. Zorn's body box? */
  private touches(cx: number, cy: number, r: number): boolean {
    const nx = clamp(cx, this.x, this.x + PLAYER.w);
    const ny = clamp(cy, this.y, this.y + PLAYER.h);
    return (cx - nx) ** 2 + (cy - ny) ** 2 <= r * r;
  }
}

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

function pick<T>(list: readonly T[], rng: () => number): T {
  return list[Math.floor(rng() * list.length)]!;
}

/** Small seeded random number generator (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
