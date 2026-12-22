// The mine: Mr. Zorn at a row of tunnels, what he has loaded from them, and the
// Gremlin's falling rocks. It knows tunnels only by number, so any topic can use
// it. Runs in fixed 1/60 s steps and knows nothing about the page.

import { DT } from './loop.ts';
import { FLOOR, PLAYER, clamp, type SimInput } from './sim.ts';

const GREMLIN_Y = 30;
/** Seconds one swing of the pick takes. */
export const DIG = 0.26;

/** What a job needs from the arena. */
export interface Dig {
  tunnels: number;
  /** The most that fits in the cart. */
  limit: number;
  /** With a full cart, a new pick takes the place of the last one. */
  swap: boolean;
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
  | { kind: 'full'; x: number; y: number }
  | { kind: 'rock'; lost: number | null; x: number; y: number };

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
    const me = this.x + PLAYER.w / 2;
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
    this.place();
  }

  /** Take one pick back out of the cart, by its place. Costs nothing. */
  unload(place: number): boolean {
    if (!(place >= 0 && place < this.picks.length)) return false;
    this.picks.splice(place, 1);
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
    this.moveGremlin();
    this.moveRocks();
  }

  private movePlayer(input: SimInput): void {
    this.hurt = Math.max(0, this.hurt - DT);
    this.safe = Math.max(0, this.safe - DT);
    this.digging = Math.max(0, this.digging - DT);
    if (input.jumpPressed && this.digging === 0 && this.hurt === 0) this.swing();
    const dir = this.hurt > 0 || this.digging > 0 ? 0 : input.dir;
    this.running = dir !== 0;
    if (dir !== 0) this.facing = dir;
    this.x = clamp(this.x + dir * PLAYER.speed * DT, 0, this.w - PLAYER.w);
  }

  private swing(): void {
    const tunnel = this.near;
    const { x } = this.tunnels[tunnel]!;
    const y = this.floorY - 50;
    if (this.picks.length >= this.dig.limit) {
      if (!this.dig.swap) {
        this.events.push({ kind: 'full', x, y });
        return;
      }
      this.picks.pop();
    }
    this.picks.push(tunnel);
    this.digging = DIG;
    this.events.push({ kind: 'dig', tunnel, x, y });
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
