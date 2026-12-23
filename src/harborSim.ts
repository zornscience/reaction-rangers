// The dock: Mr. Zorn and his launcher, the drifting ions, the hook shot and the
// Gremlin's sparks. Runs in fixed 1/60 s steps and knows nothing about the page.

import { Judge, type JudgeEvent, type Verdict } from './judge.ts';
import { DT } from './loop.ts';
import { lookalikes, ratio, shuffle, stageCompounds, type Cargo, type Compound, type HarborStage, type Ion, type Side } from './ionic.ts';
import { FLOOR, PLAYER, clamp, type SimInput } from './sim.ts';

export const TOKEN_H = 26;
const SHOT_SPEED = 430;
const GAP = 16;
const GREMLIN_Y = 30;
/** Mr. Zorn stands to the left of his launcher, so he stops short of the left edge. */
const EDGE = 14;

export interface Token {
  id: number;
  ion: Ion;
  lane: 0 | 1;
  x: number;
  w: number;
}

export interface HarborSpark {
  id: number;
  x: number;
  y: number;
}

export type HarborEvent =
  | { kind: 'load'; side: Side; ion: Ion; x: number; y: number }
  | { kind: 'spark'; lost: Side | null; x: number; y: number }
  | { kind: 'shoot' }
  /** `part` is the bay: 0 for the cation, 1 for the anion. */
  | JudgeEvent;

export const SIDES = ['cation', 'anion'] as const;

export const sideOf = (i: Ion): Side => (i.charge > 0 ? 'cation' : 'anion');

/** Room for the symbol, its small numbers and its charge. */
export function tokenWidth(i: Ion): number {
  let w = 16;
  for (const [s, n] of i.parts) w += s.length * 7 + (n > 1 ? 5 : 0);
  return Math.max(36, w + (Math.abs(i.charge) > 1 ? 10 : 6));
}

export class HarborSim {
  w: number;
  h: number;
  x: number;
  facing: -1 | 1 = 1;
  running = false;
  hurt = 0;
  safe = 0;
  tokens: Token[] = [];
  sparks: HarborSpark[] = [];
  shot: { x: number; y: number } | null = null;
  cargo: Cargo = { cation: null, anion: null };
  gremlinX: number;
  /** Seconds since the Gremlin last let a spark go. */
  sinceDrop = 9;
  /** Nothing moves and no time counts until the player's first press. */
  started = false;
  ticks = 0;
  events: HarborEvent[] = [];
  readonly judge = new Judge();

  private stage: HarborStage;
  private target: Compound;
  private others: Ion[];
  private rng: () => number;
  private speed: number;
  private bag: Ion[] = [];
  private lastSide: Side = 'cation';
  private sparkIn = 0;
  private aimX = 0;
  private ids = 0;

  constructor(stage: HarborStage, target: Compound, w: number, h: number, rng: () => number, speed = 1) {
    this.stage = stage;
    this.w = w;
    this.h = h;
    this.rng = rng;
    this.speed = speed;
    this.x = w / 2 - PLAYER.w / 2;
    this.gremlinX = this.aimX = w * 0.7;
    this.others = [...new Map(stageCompounds(stage).flatMap((c) => [c.cation, c.anion]).map((i) => [i.id, i])).values()];
    this.target = target;
    this.setTarget(target);
  }

  get floorY(): number {
    return this.h - FLOOR;
  }

  /** Pixels per second of the rows. */
  get drift(): number {
    return this.stage.drift * this.speed;
  }

  /** The middle of each row of ions. */
  laneY(lane: 0 | 1): number {
    return Math.round(this.h * (lane === 0 ? 0.265 : 0.41));
  }

  /** A new crate: empty bays, planning time, and the rows already full of ions to look over. */
  setTarget(target: Compound): void {
    this.target = target;
    this.cargo = { cation: null, anion: null };
    this.judge.reset();
    this.sparks = [];
    this.shot = null;
    this.started = false;
    this.sparkIn = this.stage.spark * 0.8;
    this.bag = [];
    this.fill();
  }

  resize(w: number, h: number): void {
    const scale = w / this.w;
    this.w = w;
    this.h = h;
    this.x = clamp(this.x * scale, EDGE, w - PLAYER.w);
    this.gremlinX *= scale;
    this.aimX *= scale;
    for (const s of this.sparks) s.x *= scale;
    this.judge.resize(scale);
    this.shot = null;
    this.fill();
  }

  /** A bay with another ion in it, or with more than the lowest ratio needs, is over. */
  get verdict(): Verdict {
    const need = ratio(this.target);
    const over = SIDES.findIndex((s) => this.cargo[s] && (this.cargo[s].ion.id !== this.target[s].id || this.cargo[s].n > need[s]));
    if (over >= 0) return { over };
    return SIDES.every((s) => this.cargo[s]?.n === need[s]) ? 'right' : 'open';
  }

  /** Empty one bay. */
  clear(part: number): void {
    this.cargo[SIDES[part]!] = null;
    this.judge.reset();
  }

  /** The ion the hook would catch from here, if it is shot now. */
  get aim(): Token | null {
    const me = this.x + PLAYER.w / 2;
    const from = this.floorY - PLAYER.h - 8;
    for (const lane of [1, 0] as const) {
      const move = (((from - this.laneY(lane) - TOKEN_H / 2) / SHOT_SPEED) * this.drift) * (lane === 0 ? 1 : -1);
      const hit = this.tokens.find((t) => t.lane === lane && Math.abs(t.x + move - me) <= t.w / 2 + 2);
      if (hit) return hit;
    }
    return null;
  }

  /** Knock one ion out of a bay. */
  private lose(side: Side): void {
    const bay = this.cargo[side]!;
    bay.n -= 1;
    if (bay.n === 0) this.cargo[side] = null;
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
    this.moveTokens();
    if (!this.judge.overload) {
      this.moveShot();
      this.moveGremlin();
      this.moveSparks();
    }
    this.heard(this.judge.step(this.verdict, this.x + PLAYER.w / 2));
  }

  private heard(e: JudgeEvent | null): void {
    if (!e) return;
    if (e.kind === 'over') this.sparks = [];
    if (e.kind === 'cleared') this.clear(e.part);
    this.events.push(e);
  }

  private movePlayer(input: SimInput): void {
    this.hurt = Math.max(0, this.hurt - DT);
    this.safe = Math.max(0, this.safe - DT);
    const dir = this.hurt > 0 ? 0 : input.dir;
    this.running = dir !== 0;
    if (dir !== 0) this.facing = dir;
    this.x = clamp(this.x + dir * PLAYER.speed * DT, EDGE, this.w - PLAYER.w);
    if (input.jumpPressed && !this.shot && this.hurt === 0 && !this.judge.overload) {
      this.shot = { x: this.x + PLAYER.w / 2, y: this.floorY - PLAYER.h - 8 };
      this.events.push({ kind: 'shoot' });
    }
  }

  /** The top row drifts right and the lower one left. */
  private moveTokens(): void {
    const move = this.drift * DT;
    for (const t of this.tokens) t.x += t.lane === 0 ? move : -move;
    this.tokens = this.tokens.filter((t) => (t.lane === 0 ? t.x - t.w / 2 < this.w + 4 : t.x + t.w / 2 > -4));
    for (const lane of [0, 1] as const) {
      const row = this.tokens.filter((t) => t.lane === lane);
      const last = row[row.length - 1];
      const room = !last ? Infinity : lane === 0 ? last.x - last.w / 2 : this.w - last.x - last.w / 2;
      if (room < GAP) continue;
      const next = this.token(lane);
      next.x = lane === 0 ? -next.w / 2 : this.w + next.w / 2;
      this.tokens.push(next);
    }
  }

  private fill(): void {
    this.tokens = [];
    for (const lane of [0, 1] as const) {
      let edge = lane === 0 ? 6 : 20;
      for (;;) {
        const t = this.token(lane);
        if (edge + t.w > this.w) break;
        // The newest ion is always last in its row, next to where the row comes in.
        t.x = lane === 0 ? this.w - edge - t.w / 2 : edge + t.w / 2;
        this.tokens.push(t);
        edge += t.w + GAP;
      }
    }
  }

  private token(lane: 0 | 1): Token {
    if (this.bag.length === 0) this.bag = this.mix();
    const ion = this.bag.pop()!;
    return { id: ++this.ids, ion, lane, x: 0, w: tokenWidth(ion) };
  }

  /** The right ions come no more often than their look-alikes, so counting what floats by gives nothing away. */
  private mix(): Ion[] {
    const { cation, anion } = this.target;
    const pick = (list: readonly Ion[]): Ion => list[Math.floor(this.rng() * list.length)]!;
    const rest = this.others.filter((i) => i.id !== cation.id && i.id !== anion.id);
    return shuffle([cation, anion, pick(lookalikes(cation)), pick(lookalikes(anion)), pick(rest)], this.rng);
  }

  private moveShot(): void {
    const s = this.shot;
    if (!s) return;
    s.y -= SHOT_SPEED * DT;
    const hit = this.tokens.find((t) => Math.abs(t.x - s.x) <= t.w / 2 + 2 && Math.abs(this.laneY(t.lane) - s.y) <= TOKEN_H / 2);
    if (hit) {
      this.shot = null;
      this.load(hit);
    } else if (s.y < 4) this.shot = null;
  }

  private load(t: Token): void {
    const side = sideOf(t.ion);
    const bay = this.cargo[side];
    const y = this.laneY(t.lane);
    if (bay?.ion.id === t.ion.id) bay.n += 1;
    else this.cargo[side] = { ion: t.ion, n: 1 };
    this.lastSide = side;
    this.tokens = this.tokens.filter((k) => k !== t);
    this.events.push({ kind: 'load', side, ion: t.ion, x: t.x, y });
    this.heard(this.judge.added(this.verdict, this.x + PLAYER.w / 2, this.w, this.speed));
  }

  private moveGremlin(): void {
    const gap = this.aimX - this.gremlinX;
    const move = 70 * this.speed * DT;
    if (Math.abs(gap) <= move) {
      this.gremlinX = this.aimX;
      this.aimX = 28 + this.rng() * (this.w - 56);
    } else this.gremlinX += Math.sign(gap) * move;
    if (this.stage.spark <= 0) return;
    this.sparkIn -= DT;
    if (this.sparkIn <= 0) {
      this.sparks.push({ id: ++this.ids, x: this.gremlinX, y: GREMLIN_Y + 14 });
      this.sinceDrop = 0;
      this.sparkIn += this.stage.spark / this.speed;
    }
  }

  /** Sparks fall straight down. One that hits knocks the last kind of ion loaded out of its bay. */
  private moveSparks(): void {
    const top = this.floorY - PLAYER.h;
    this.sparks = this.sparks.filter((s) => {
      s.y += 105 * this.speed * DT;
      const near = clamp(s.x, this.x, this.x + PLAYER.w);
      if (this.safe === 0 && s.y > top - 5 && Math.abs(s.x - near) <= 5) {
        const side = this.cargo[this.lastSide] ? this.lastSide : this.cargo.cation ? 'cation' : this.cargo.anion ? 'anion' : null;
        if (side) this.lose(side);
        this.hurt = 0.35;
        this.safe = 1.3;
        this.events.push({ kind: 'spark', lost: side, x: s.x, y: s.y });
        return false;
      }
      return s.y < this.floorY - 6;
    });
  }
}
