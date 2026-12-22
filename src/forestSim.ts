// The clearing: Mr. Zorn under the molecule, one stump for each thing he can
// change, the Gremlin's burrs and the sun on its way down. Runs in fixed 1/60 s
// steps and knows nothing about the page.

import { DT } from './loop.ts';
import { slotsFor, type ForestStage, type ForestTarget, type Slot } from './molecules.ts';
import { FLOOR, PLAYER, clamp, type SimInput } from './sim.ts';

const GREMLIN_Y = 30;
/** Seconds one piece takes to place, and how long the button is held before it repeats. */
export const PLACE = 0.18;
const HOLD = 0.42;

export interface Burr {
  id: number;
  x: number;
  y: number;
}

export type ForestEvent =
  | { kind: 'place'; slot: number; x: number; y: number }
  | { kind: 'full'; x: number; y: number }
  | { kind: 'burr'; lost: number | null; x: number; y: number }
  | { kind: 'dusk' };

export class ForestSim {
  w: number;
  h: number;
  x: number;
  facing: -1 | 1 = 1;
  running = false;
  hurt = 0;
  safe = 0;
  slots: Slot[] = [];
  /** The value at each stump: pairs, a dial's place or a number of atoms. */
  vals: number[] = [];
  /** The middle of each stump. */
  stumps: number[] = [];
  burrs: Burr[] = [];
  /** Time left in the piece he is placing now. */
  placing = 0;
  /** How far the sun has gone down: 1 is dusk. It starts with the first piece. */
  day = 0;
  lit = false;
  gremlinX: number;
  sinceDrop = 9;
  /** Nothing moves and no time counts until the player's first press. */
  started = false;
  ticks = 0;
  events: ForestEvent[] = [];

  private stage: ForestStage;
  private rng: () => number;
  private speed: number;
  private burrIn = 0;
  private held = 0;
  private aimX: number;
  private ids = 0;

  constructor(stage: ForestStage, target: ForestTarget, w: number, h: number, rng: () => number, speed = 1) {
    this.stage = stage;
    this.w = w;
    this.h = h;
    this.rng = rng;
    this.speed = speed;
    this.x = w / 2 - PLAYER.w / 2;
    this.gremlinX = this.aimX = w * 0.7;
    this.setTarget(target);
  }

  get floorY(): number {
    return this.h - FLOOR;
  }

  /** The stump he is standing at. */
  get near(): number {
    const me = this.x + PLAYER.w / 2;
    return this.stumps.reduce((best, x, i) => (Math.abs(x - me) < Math.abs(this.stumps[best]! - me) ? i : best), 0);
  }

  /** The sun is still up, so a molecule finished now earns the bonus. */
  get early(): boolean {
    return this.day < 1;
  }

  setTarget(target: ForestTarget): void {
    this.slots = slotsFor(target);
    this.vals = this.slots.map((s) => s.min);
    this.burrs = [];
    this.placing = this.held = this.day = 0;
    this.lit = false;
    this.started = false;
    this.burrIn = this.stage.burr * 0.8;
    this.place();
  }

  /** Spread the stumps evenly. On wide screens they keep out of the corners, where the touch pads are. */
  private place(): void {
    const n = this.slots.length;
    const gap = Math.min(n > 5 ? 40 : n > 3 ? 78 : 124, (this.w - (n > 5 ? 32 : 0)) / (n > 5 ? n - 1 : n));
    this.stumps = this.slots.map((_, i) => Math.round(this.w / 2 + (i - (n - 1) / 2) * gap));
  }

  resize(w: number, h: number): void {
    const scale = w / this.w;
    this.w = w;
    this.h = h;
    this.x = clamp(this.x * scale, 0, w - PLAYER.w);
    this.gremlinX *= scale;
    this.aimX *= scale;
    for (const b of this.burrs) b.x *= scale;
    this.place();
  }

  /** Take the last step at a stump back. Costs nothing. */
  take(i: number): boolean {
    const s = this.slots[i]!;
    if (this.vals[i]! > s.min) this.vals[i]! -= 1;
    else if (s.dial) this.vals[i] = s.max;
    else return false;
    return true;
  }

  step(input: SimInput): void {
    if (!this.started) {
      if (input.dir === 0 && !input.jumpPressed) return;
      this.started = true;
    }
    this.ticks += 1;
    this.sinceDrop += DT;
    this.movePlayer(input);
    if (this.lit && this.day < 1) {
      this.day = Math.min(1, this.day + (DT * this.speed) / this.stage.dusk);
      if (this.day >= 1) this.events.push({ kind: 'dusk' });
    }
    this.moveGremlin();
    this.moveBurrs();
  }

  private movePlayer(input: SimInput): void {
    this.hurt = Math.max(0, this.hurt - DT);
    this.safe = Math.max(0, this.safe - DT);
    this.placing = Math.max(0, this.placing - DT);
    // Standing still with the button held keeps placing, because some atoms take three pairs.
    this.held = input.jumpHeld && input.dir === 0 ? this.held + DT : 0;
    const again = this.held > HOLD && !this.slots[this.near]!.dial && this.vals[this.near]! < this.slots[this.near]!.max;
    if ((input.jumpPressed || again) && this.placing === 0 && this.hurt === 0) this.put();
    const dir = this.hurt > 0 || this.placing > 0 ? 0 : input.dir;
    this.running = dir !== 0;
    if (dir !== 0) this.facing = dir;
    this.x = clamp(this.x + dir * PLAYER.speed * DT, 0, this.w - PLAYER.w);
  }

  private put(): void {
    const i = this.near;
    const s = this.slots[i]!;
    const [x, y] = [this.stumps[i]!, this.floorY - 70];
    if (this.vals[i]! < s.max) this.vals[i]! += 1;
    else if (s.dial) this.vals[i] = s.min;
    else {
      this.events.push({ kind: 'full', x, y });
      return;
    }
    this.placing = PLACE;
    this.lit = true;
    this.events.push({ kind: 'place', slot: i, x, y });
  }

  private moveGremlin(): void {
    const gap = this.aimX - this.gremlinX;
    const move = 70 * this.speed * DT;
    if (Math.abs(gap) <= move) {
      this.gremlinX = this.aimX;
      this.aimX = 28 + this.rng() * (this.w - 56);
    } else this.gremlinX += Math.sign(gap) * move;
    if (this.stage.burr <= 0) return;
    this.burrIn -= DT;
    if (this.burrIn <= 0) {
      this.burrs.push({ id: ++this.ids, x: this.gremlinX, y: GREMLIN_Y + 14 });
      this.sinceDrop = 0;
      this.burrIn += this.stage.burr / this.speed;
    }
  }

  /** Burrs fall straight down. One that hits him undoes a step at the stump he is at. */
  private moveBurrs(): void {
    const top = this.floorY - PLAYER.h;
    this.burrs = this.burrs.filter((b) => {
      b.y += 105 * this.speed * DT;
      const close = clamp(b.x, this.x, this.x + PLAYER.w);
      if (this.safe === 0 && b.y > top - 5 && Math.abs(b.x - close) <= 5) {
        const i = this.near;
        const lost = this.vals[i]! > this.slots[i]!.min && this.take(i) ? i : null;
        this.hurt = 0.35;
        this.safe = 1.3;
        this.events.push({ kind: 'burr', lost, x: b.x, y: b.y });
        return false;
      }
      return b.y < this.floorY - 6;
    });
  }
}
