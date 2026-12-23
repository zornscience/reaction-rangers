// The sorting floor: Mr. Zorn in front of the gates, the card on the board, where
// each card was sent, and the Gremlin's sparks. Cards and gates are only numbers
// here, so any world can use it. Runs in fixed 1/60 s steps.

import { DT } from './loop.ts';
import { FLOOR, PLAYER, clamp, type SimInput } from './sim.ts';

const GREMLIN_Y = 30;
/** Seconds a card takes to run down its cable. */
export const SEND = 0.34;

export interface Gate {
  /** The middle of the gate, and its width. */
  x: number;
  w: number;
}

export interface SorterSpark {
  id: number;
  x: number;
  y: number;
}

export type SorterEvent =
  | { kind: 'send'; card: number; gate: number; x: number; y: number }
  /** The card has reached its gate, where it is judged. */
  | { kind: 'land'; card: number; gate: number; x: number; y: number }
  | { kind: 'empty'; x: number; y: number }
  | { kind: 'spark'; lost: number | null; x: number; y: number };

export class SorterSim {
  w: number;
  h: number;
  x: number;
  facing: -1 | 1 = 1;
  running = false;
  hurt = 0;
  safe = 0;
  gates: Gate[] = [];
  /** The gate each card was sent to, or null. */
  placed: (number | null)[] = [];
  /** The card on the board, or null when all of them are sorted. */
  current: number | null = 0;
  /** The card running down a cable now, and the time it has left. */
  sending: { card: number; gate: number; left: number } | null = null;
  sparks: SorterSpark[] = [];
  gremlinX: number;
  sinceDrop = 9;
  /** Nothing moves and no time counts until the player's first press. */
  started = false;
  ticks = 0;
  events: SorterEvent[] = [];

  /** Seconds between sparks, or 0 for none. */
  private every: number;
  private rng: () => number;
  private speed: number;
  private sparkIn = 0;
  private aimX: number;
  private ids = 0;
  /** Cards in the order they were sent, the last one at the end. */
  private sent: number[] = [];

  constructor(every: number, w: number, h: number, rng: () => number, speed = 1) {
    this.every = every;
    this.w = w;
    this.h = h;
    this.rng = rng;
    this.speed = speed;
    this.x = w / 2 - PLAYER.w / 2;
    this.gremlinX = this.aimX = w * 0.7;
  }

  get floorY(): number {
    return this.h - FLOOR;
  }

  /** The gate he is standing at. */
  get near(): number {
    const me = this.x + PLAYER.w / 2;
    return this.gates.reduce((best, g, i) => (Math.abs(g.x - me) < Math.abs(this.gates[best]!.x - me) ? i : best), 0);
  }

  /** A new tray, with its first card on the board. */
  setTray(cards: number, gates: number): void {
    this.placed = Array.from({ length: cards }, () => null);
    this.current = 0;
    this.sent = [];
    this.sending = null;
    this.sparks = [];
    this.started = false;
    this.sparkIn = this.every * 0.8;
    this.gates = Array.from({ length: gates }, () => ({ x: 0, w: 0 }));
    this.place();
  }

  private place(): void {
    const n = this.gates.length;
    const gap = this.w < 360 ? 6 : 14;
    const w = Math.min(118, Math.floor((this.w - 12 - gap * (n - 1)) / n));
    const left = (this.w - w * n - gap * (n - 1)) / 2;
    this.gates = this.gates.map((_, i) => ({ x: Math.round(left + i * (w + gap) + w / 2), w }));
  }

  resize(w: number, h: number): void {
    const scale = w / this.w;
    this.w = w;
    this.h = h;
    this.x = clamp(this.x * scale, 0, w - PLAYER.w);
    this.gremlinX *= scale;
    this.aimX *= scale;
    for (const s of this.sparks) s.x *= scale;
    this.place();
  }

  /** Put a card on the board. One that was sent comes back. */
  pick(card: number): boolean {
    if (card < 0 || card >= this.placed.length || card === this.current) return false;
    this.placed[card] = null;
    this.sent = this.sent.filter((c) => c !== card);
    this.current = card;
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
    this.moveSparks();
  }

  private movePlayer(input: SimInput): void {
    this.hurt = Math.max(0, this.hurt - DT);
    this.safe = Math.max(0, this.safe - DT);
    if (this.sending && (this.sending.left -= DT) <= 0) {
      const { card, gate } = this.sending;
      this.sending = null;
      this.events.push({ kind: 'land', card, gate, x: this.gates[gate]!.x, y: this.floorY - 48 });
    }
    if (input.jumpPressed && !this.sending && this.hurt === 0) this.send();
    const dir = this.hurt > 0 || this.sending ? 0 : input.dir;
    this.running = dir !== 0;
    if (dir !== 0) this.facing = dir;
    this.x = clamp(this.x + dir * PLAYER.speed * DT, 0, this.w - PLAYER.w);
  }

  private send(): void {
    const gate = this.near;
    const { x } = this.gates[gate]!;
    const y = this.floorY - 48; // a pop-up from here stays under the gate signs
    const card = this.current;
    if (card === null) {
      this.events.push({ kind: 'empty', x, y });
      return;
    }
    this.placed[card] = gate;
    this.sent.push(card);
    this.sending = { card, gate, left: SEND };
    // The next unsorted card comes up, starting after this one.
    const n = this.placed.length;
    this.current = this.placed.map((_, i) => (card + 1 + i) % n).find((i) => this.placed[i] === null) ?? null;
    this.events.push({ kind: 'send', card, gate, x, y });
  }

  private moveGremlin(): void {
    const gap = this.aimX - this.gremlinX;
    const move = 70 * this.speed * DT;
    if (Math.abs(gap) <= move) {
      this.gremlinX = this.aimX;
      this.aimX = 28 + this.rng() * (this.w - 56);
    } else this.gremlinX += Math.sign(gap) * move;
    if (this.every <= 0) return;
    this.sparkIn -= DT;
    if (this.sparkIn <= 0) {
      this.sparks.push({ id: ++this.ids, x: this.gremlinX, y: GREMLIN_Y + 14 });
      this.sinceDrop = 0;
      this.sparkIn += this.every / this.speed;
    }
  }

  /** Sparks fall straight down. One that hits him sends the last card back to the board. */
  private moveSparks(): void {
    const top = this.floorY - PLAYER.h;
    this.sparks = this.sparks.filter((s) => {
      s.y += 105 * this.speed * DT;
      const close = clamp(s.x, this.x, this.x + PLAYER.w);
      if (this.safe === 0 && s.y > top - 5 && Math.abs(s.x - close) <= 5) {
        const lost = this.sent[this.sent.length - 1] ?? null;
        if (lost !== null) {
          if (this.sending?.card === lost) this.sending = null;
          this.pick(lost);
        }
        this.hurt = 0.35;
        this.safe = 1.3;
        this.events.push({ kind: 'spark', lost, x: s.x, y: s.y });
        return false;
      }
      return s.y < this.floorY - 6;
    });
  }
}
