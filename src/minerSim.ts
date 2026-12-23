// The mine: Mr. Zorn at a row of tunnels, what he has loaded from them, and the
// Gremlin's falling rocks. It knows tunnels only by number, so any topic can use
// it. Runs in fixed 1/60 s steps and knows nothing about the page.

import { Judge, type JudgeEvent, type Verdict } from './judge.ts';
import { DT } from './loop.ts';
import { FLOOR, PLAYER, clamp, type SimInput } from './sim.ts';

const GREMLIN_Y = 30;
/** Seconds one swing of the pick takes. */
export const DIG = 0.26;

/** What a job needs from the arena. */
export interface Dig {
  tunnels: number;
  /** For a cart that is counted: what the picks add up to. Without it, whoever listens judges each pick. */
  verdict?: (picks: readonly number[]) => Verdict;
}

export interface Tunnel {
  /** The middle of the tunnel, and the width of its sign. */
  x: number;
  w: number;
}

export interface Rock {
  x: number;
  y: number;
}

export type MinerEvent =
  | { kind: 'dig'; tunnel: number; x: number; y: number }
  | { kind: 'rock'; lost: number | null; x: number; y: number }
  | JudgeEvent;

export class MinerSim {
  w: number;
  h: number;
  x: number;
  facing: -1 | 1 = 1;
  running = false;
  hurt = 0;
  safe = 0;
  /** The tunnels he has dug in, in order. */
  picks: number[] = [];
  tunnels: Tunnel[] = [];
  rocks: Rock[] = [];
  /** Time left in this swing. */
  digging = 0;
  gremlinX: number;
  sinceDrop = 9;
  /** Nothing moves and no time counts until the player's first press. */
  started = false;
  ticks = 0;
  events: MinerEvent[] = [];
  readonly judge = new Judge();

  private dig: Dig;
  private rock: number;
  private rng: () => number;
  private speed: number;
  private rockIn = 0;
  private aimX: number;

  /** `rock` is the time between falling rocks in seconds, or 0 for none. */
  constructor(rock: number, dig: Dig, w: number, h: number, rng: () => number, speed = 1) {
    this.rock = rock;
    this.dig = dig;
    this.w = w;
    this.h = h;
    this.rng = rng;
    this.speed = speed;
    this.x = w / 2 - PLAYER.w / 2;
    this.gremlinX = this.aimX = w * 0.7;
    this.setJob(dig);
  }

  get floorY(): number {
    return this.h - FLOOR;
  }

  /** The tunnel he is standing at. */
  get near(): number {
    const { me } = this;
    return this.tunnels.reduce((best, t, i) => (Math.abs(t.x - me) < Math.abs(this.tunnels[best]!.x - me) ? i : best), 0);
  }

  /** How many times he has dug in each tunnel. */
  get counts(): number[] {
    return this.tunnels.map((_, i) => this.picks.filter((p) => p === i).length);
  }

  /** An empty cart and a new row of tunnels. */
  setJob(dig: Dig): void {
    this.dig = dig;
    this.picks = [];
    this.judge.reset();
    this.rocks = [];
    this.digging = 0;
    this.started = false;
    this.rockIn = this.rock * 0.8;
    this.place();
  }

  private place(): void {
    const { tunnels } = this.dig;
    const each = Math.min(112, (this.w - 6) / tunnels);
    const edge = (this.w - each * tunnels) / 2;
    this.tunnels = Array.from({ length: tunnels }, (_, i) => ({ x: Math.round(edge + each * (i + 0.5)), w: Math.floor(each - 5) }));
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

  /** The last pick falls out of the cart, and he is ready for the next swing. */
  drop(): void {
    this.picks.pop();
    this.digging = 0;
  }

  /** Take everything from one tunnel out of the cart. */
  clear(tunnel: number): void {
    this.picks = this.picks.filter((p) => p !== tunnel);
    this.judge.reset();
  }

  private get verdict(): Verdict {
    return this.dig.verdict?.(this.picks) ?? 'open';
  }

  private get me(): number {
    return this.x + PLAYER.w / 2;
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
      this.moveGremlin();
      this.moveRocks();
    }
    this.heard(this.judge.step(this.verdict, this.me));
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
    this.digging = Math.max(0, this.digging - DT);
    if (input.jumpPressed && this.digging === 0 && this.hurt === 0 && !this.judge.overload) this.swing();
    const dir = this.hurt > 0 || this.digging > 0 ? 0 : input.dir;
    this.running = dir !== 0;
    if (dir !== 0) this.facing = dir;
    this.x = clamp(this.x + dir * PLAYER.speed * DT, 0, this.w - PLAYER.w);
  }

  private swing(): void {
    const tunnel = this.near;
    const { x } = this.tunnels[tunnel]!;
    const y = this.floorY - 50;
    this.picks.push(tunnel);
    this.digging = DIG;
    this.events.push({ kind: 'dig', tunnel, x, y });
    this.heard(this.judge.added(this.verdict, this.me, this.w, this.speed));
  }

  private moveGremlin(): void {
    const gap = this.aimX - this.gremlinX;
    const move = 70 * this.speed * DT;
    if (Math.abs(gap) <= move) {
      this.gremlinX = this.aimX;
      this.aimX = 28 + this.rng() * (this.w - 56);
    } else this.gremlinX += Math.sign(gap) * move;
    if (this.rock <= 0) return;
    this.rockIn -= DT;
    if (this.rockIn <= 0) {
      this.rocks.push({ x: this.gremlinX, y: GREMLIN_Y + 14 });
      this.sinceDrop = 0;
      this.rockIn += this.rock / this.speed;
    }
  }

  /** A rock that hits him knocks the last pick out of the cart. */
  private moveRocks(): void {
    const top = this.floorY - PLAYER.h;
    this.rocks = this.rocks.filter((r) => {
      r.y += 105 * this.speed * DT;
      const close = clamp(r.x, this.x, this.x + PLAYER.w);
      if (this.safe === 0 && r.y > top - 5 && Math.abs(r.x - close) <= 5) {
        const lost = this.picks.pop() ?? null;
        this.hurt = 0.35;
        this.safe = 1.3;
        this.events.push({ kind: 'rock', lost, x: r.x, y: r.y });
        return false;
      }
      return r.y < this.floorY - 6;
    });
  }
}
