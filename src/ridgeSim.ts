// The gorge: Mr. Zorn at the foot of the bridge, one pier for each formula, the
// planks on them, the Gremlin's rocks and the cart on its way. Runs in fixed
// 1/60 s steps and knows nothing about the page.

import { type Equation, type RidgeStage } from './equations.ts';
import { Judge, countVerdict, type JudgeEvent } from './judge.ts';
import { DT } from './loop.ts';
import { FLOOR, PLAYER, clamp, type SimInput } from './sim.ts';

const GREMLIN_Y = 30;
/** Seconds one plank takes to lay. */
export const LAY = 0.26;

export interface Pier {
  /** The middle of the pier, and the width of its sign. */
  x: number;
  w: number;
}

export interface Rock {
  id: number;
  x: number;
  y: number;
}

export type RidgeEvent =
  | { kind: 'lay'; pier: number; x: number; y: number }
  | { kind: 'rock'; lost: number | null; x: number; y: number }
  | { kind: 'arrive' }
  | JudgeEvent;

/** Room for a coefficient and the formula, at the size the signs are written. */
export function signWidth(formula: string): number {
  let w = 17;
  for (const ch of formula) w += /\d/.test(ch) ? 5 : ch === '(' || ch === ')' ? 4 : /[a-z]/.test(ch) ? 6 : 7;
  return Math.max(34, w);
}

export class RidgeSim {
  w: number;
  h: number;
  x: number;
  facing: -1 | 1 = 1;
  running = false;
  hurt = 0;
  safe = 0;
  /** Planks on each pier: the coefficients. */
  stacks: number[] = [];
  piers: Pier[] = [];
  rocks: Rock[] = [];
  /** Time left in the plank he is laying now. */
  laying = 0;
  /** How far the cart has come: 1 is at the gap. It sets off with the first plank. */
  cart = 0;
  rolling = false;
  gremlinX: number;
  sinceDrop = 9;
  /** Nothing moves and no time counts until the player's first press. */
  started = false;
  ticks = 0;
  events: RidgeEvent[] = [];
  readonly judge = new Judge();

  private stage: RidgeStage;
  private eq: Equation;
  private rng: () => number;
  private speed: number;
  private rockIn = 0;
  private aimX: number;
  private ids = 0;

  constructor(stage: RidgeStage, eq: Equation, w: number, h: number, rng: () => number, speed = 1) {
    this.stage = stage;
    this.eq = eq;
    this.w = w;
    this.h = h;
    this.rng = rng;
    this.speed = speed;
    this.x = w / 2 - PLAYER.w / 2;
    this.gremlinX = this.aimX = w * 0.7;
    this.setTarget(eq);
  }

  get floorY(): number {
    return this.h - FLOOR;
  }

  /** The pier he is standing at. */
  get near(): number {
    const me = this.x + PLAYER.w / 2;
    return this.piers.reduce((best, p, i) => (Math.abs(p.x - me) < Math.abs(this.piers[best]!.x - me) ? i : best), 0);
  }

  /** The cart is still on its way, so a bridge finished now earns the bonus. */
  get early(): boolean {
    return this.cart < 1;
  }

  /** A new bridge with empty piers. A formula alone means 1 of it, so that one plank is laid too. */
  setTarget(eq: Equation): void {
    this.eq = eq;
    this.stacks = eq.formulas.map(() => 0);
    this.judge.reset();
    this.rocks = [];
    this.laying = 0;
    this.cart = 0;
    this.rolling = false;
    this.started = false;
    this.rockIn = this.stage.rock * 0.8;
    this.place();
  }

  /** Spread the piers over the gorge, each with room for its sign. */
  private place(): void {
    const widths = this.eq.formulas.map(signWidth);
    const total = widths.reduce((a, b) => a + b, 0);
    const gap = Math.min(48, (this.w - 12 - total) / (widths.length - 1));
    let edge = (this.w - total - gap * (widths.length - 1)) / 2;
    this.piers = widths.map((w) => {
      const x = Math.round(edge + w / 2);
      edge += w + gap;
      return { x, w };
    });
  }

  resize(w: number, h: number): void {
    const scale = w / this.w;
    this.w = w;
    this.h = h;
    this.x = clamp(this.x * scale, 0, w - PLAYER.w);
    this.gremlinX *= scale;
    this.aimX *= scale;
    for (const r of this.rocks) r.x *= scale;
    this.judge.resize(scale);
    this.place();
  }

  /** Take every plank off a pier. */
  clear(pier: number): void {
    this.stacks[pier] = 0;
    this.judge.reset();
  }

  step(input: SimInput): void {
    if (this.judge.halt) return;
    if (!this.started) {
      if (input.dir === 0 && !input.jumpPressed) return;
      this.started = true;
    }
    this.ticks += 1;
    this.sinceDrop += DT;
    this.movePlayer(input);
    if (!this.judge.overload) {
      this.moveCart();
      this.moveGremlin();
      this.moveRocks();
    }
    this.heard(this.judge.step(countVerdict(this.stacks, this.eq.answer), this.x + PLAYER.w / 2));
  }

  private heard(e: JudgeEvent | null): void {
    if (!e) return;
    if (e.kind === 'over') this.rocks = [];
    if (e.kind === 'cleared') this.clear(e.part);
    this.events.push(e);
  }

  private movePlayer(input: SimInput): void {
    this.hurt = Math.max(0, this.hurt - DT);
    this.safe = Math.max(0, this.safe - DT);
    this.laying = Math.max(0, this.laying - DT);
    if (input.jumpPressed && this.laying === 0 && this.hurt === 0 && !this.judge.overload) this.lay();
    const dir = this.hurt > 0 || this.laying > 0 ? 0 : input.dir;
    this.running = dir !== 0;
    if (dir !== 0) this.facing = dir;
    this.x = clamp(this.x + dir * PLAYER.speed * DT, 0, this.w - PLAYER.w);
  }

  private lay(): void {
    const pier = this.near;
    const { x } = this.piers[pier]!;
    const y = this.floorY - 60;
    this.stacks[pier]! += 1;
    this.laying = LAY;
    this.rolling = true;
    this.events.push({ kind: 'lay', pier, x, y });
    this.heard(this.judge.added(countVerdict(this.stacks, this.eq.answer), this.x + PLAYER.w / 2, this.w, this.speed));
  }

  private moveCart(): void {
    if (!this.rolling || this.cart >= 1) return;
    this.cart = Math.min(1, this.cart + (DT * this.speed) / this.stage.cart);
    if (this.cart >= 1) this.events.push({ kind: 'arrive' });
  }

  private moveGremlin(): void {
    const gap = this.aimX - this.gremlinX;
    const move = 70 * this.speed * DT;
    if (Math.abs(gap) <= move) {
      this.gremlinX = this.aimX;
      this.aimX = 28 + this.rng() * (this.w - 56);
    } else this.gremlinX += Math.sign(gap) * move;
    if (this.stage.rock <= 0) return;
    this.rockIn -= DT;
    if (this.rockIn <= 0) {
      this.rocks.push({ id: ++this.ids, x: this.gremlinX, y: GREMLIN_Y + 14 });
      this.sinceDrop = 0;
      this.rockIn += this.stage.rock / this.speed;
    }
  }

  /** Rocks fall straight down. One that hits him knocks a plank off the pier he is at. */
  private moveRocks(): void {
    const top = this.floorY - PLAYER.h;
    this.rocks = this.rocks.filter((r) => {
      r.y += 105 * this.speed * DT;
      const close = clamp(r.x, this.x, this.x + PLAYER.w);
      if (this.safe === 0 && r.y > top - 5 && Math.abs(r.x - close) <= 5) {
        const pier = this.near;
        const lost = this.stacks[pier]! > 0 ? pier : null;
        if (lost !== null) this.stacks[pier]! -= 1;
        this.hurt = 0.35;
        this.safe = 1.3;
        this.events.push({ kind: 'rock', lost, x: r.x, y: r.y });
        return false;
      }
      return r.y < this.floorY - 6;
    });
  }
}
