// Boss fights, the final battle and the Warm-Up Mission: which stages the
// questions come from, the score, and the arena where Mr. Zorn runs to a
// console and fires a repair beam. No drawing and no page.

import type { Save } from './progress.ts';
import { REGISTRY, WORLDS, type AnyStageId, type WorldId } from './registry.ts';
import { shuffle } from './ionic.ts';
import { HEARTS } from './run.ts';
import { DT } from './loop.ts';
import { FLOOR, PLAYER, clamp, type SimInput } from './sim.ts';

type Rng = () => number;
export type BossId = WorldId | 'final';
/** `class` is two halves of a class repairing one machine together. */
export type BattleKind = BossId | 'warmup' | 'class';

export const BOSS_REPAIRS = 10;
export const WARMUP_QUESTIONS = 5;
/** Days without practice before a stage needs a tune-up. */
export const TUNE_UP_AFTER = 21;

export const stagesOf = (world: WorldId): AnyStageId[] => REGISTRY[world].stages.map((s) => s.id);
export const ALL_STAGES: readonly AnyStageId[] = WORLDS.flatMap(stagesOf);
export const worldOf = (stage: AnyStageId): WorldId => WORLDS.find((w) => stagesOf(w).includes(stage))!;

/** Days since 1970 on this device's calendar. */
export const today = (now = new Date()): number => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);

export const needsTuneUp = (save: Save, stage: AnyStageId, day = today()): boolean =>
  save.played[stage] !== undefined && day - save.played[stage]! >= TUNE_UP_AFTER;

/** A world is restored with a star on each stage and its machine repaired. */
export const isRestored = (save: Save, world: WorldId): boolean => !!save.bosses[world] && stagesOf(world).every((s) => save.stars[s]);
export const restoredWorlds = (save: Save): WorldId[] => WORLDS.filter((w) => isRestored(save, w));

// Which questions ---------------------------------------------------------------------

/** Pick a stage, more often one with more mistakes. */
export function weighted(stages: readonly AnyStageId[], misses: Save['misses'], rng: Rng): AnyStageId {
  const weight = (s: AnyStageId): number => 0.5 + (misses[s] ?? 0);
  let at = rng() * stages.reduce((sum, s) => sum + weight(s), 0);
  return stages.find((s) => (at -= weight(s)) < 0) ?? stages[stages.length - 1]!;
}

/** Ten stages for a boss: half spread over all four, half where the mistakes are. */
export function bossPlan(world: WorldId, misses: Save['misses'], rng: Rng): AnyStageId[] {
  const stages = stagesOf(world);
  return shuffle([...stages, stages[Math.floor(rng() * stages.length)]!, ...Array.from({ length: BOSS_REPAIRS / 2 }, () => weighted(stages, misses, rng))], rng);
}

/** Two stages of every world for the final battle. */
export function finalPlan(misses: Save['misses'], rng: Rng): AnyStageId[] {
  return shuffle(WORLDS.flatMap((w) => {
    const first = weighted(stagesOf(w), misses, rng);
    return [first, weighted(stagesOf(w).filter((s) => s !== first), misses, rng)];
  }), rng);
}

/** Five different stages already played: tune-ups first, then the ones with mistakes. Before any play, the chosen world's. */
export function warmupPlan(save: Save, rng: Rng, day = today()): AnyStageId[] {
  const played = ALL_STAGES.filter((s) => save.played[s] !== undefined);
  const due = shuffle(played.filter((s) => needsTuneUp(save, s, day)), rng);
  let rest = played.filter((s) => !due.includes(s));
  const plan = due.slice(0, WARMUP_QUESTIONS);
  while (plan.length < WARMUP_QUESTIONS && rest.length) {
    const s = weighted(rest, save.misses, rng);
    plan.push(s);
    rest = rest.filter((r) => r !== s);
  }
  const again = plan.length ? [...plan] : shuffle(stagesOf(save.world), rng);
  while (plan.length < WARMUP_QUESTIONS) plan.push(again[plan.length % again.length]!);
  return shuffle(plan, rng);
}

/** Ten stages from these worlds for a class battle, spread as evenly as they go. */
export function classPlan(worlds: readonly WorldId[], rng: Rng): AnyStageId[] {
  const pool = shuffle((worlds.length ? worlds : WORLDS).flatMap(stagesOf), rng);
  return Array.from({ length: BOSS_REPAIRS }, (_, i) => pool[i % pool.length]!);
}

// The score -------------------------------------------------------------------------------

export class Battle {
  kind: BattleKind;
  /** The stage of every question still to come and already asked. A miss adds one. */
  queue: AnyStageId[];
  /** Repairs needed to win. */
  needed: number;
  index = 0;
  repaired = 0;
  /** Null in a warm-up and a class battle, which have no hearts to lose. */
  hearts: number | null;
  streak = 0;
  bestStreak = 0;
  missed = 0;
  /** Questions missed the first time they came up. */
  missedFirst = 0;
  xp = 0;
  /** One round of Quick Play: whoever strings the rounds together brings a miss back. */
  private solo: boolean;
  /** Places in the queue that are there because of a miss. */
  private back = new Set<number>();

  constructor(kind: BattleKind, plan: AnyStageId[], solo = false) {
    this.kind = kind;
    this.queue = plan;
    this.needed = plan.length;
    this.hearts = kind === 'warmup' || kind === 'class' ? null : HEARTS;
    this.solo = solo;
  }

  get stage(): AnyStageId {
    return this.queue[this.index]!;
  }

  /** A warm-up is over after its questions, and the ones that came back. */
  get won(): boolean {
    return this.kind === 'warmup' ? this.index >= this.queue.length : this.repaired >= this.needed;
  }

  get lost(): boolean {
    return this.hearts === 0;
  }

  /** 3 for no misses, 2 for one, 1 for a win with more. */
  get stars(): 1 | 2 | 3 {
    return this.missed === 0 ? 3 : this.missed === 1 ? 2 : 1;
  }

  /** A miss now would bring the same kind of question back. In a warm-up each one comes back once. */
  get returns(): boolean {
    return !this.solo && (this.kind !== 'warmup' || !this.back.has(this.index));
  }

  /** A right answer. Three in a row give a heart back. */
  hit(): { xp: number; healed: boolean } {
    this.repaired += 1;
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const healed = this.hearts !== null && this.hearts < HEARTS && this.streak % 3 === 0;
    if (healed) this.hearts! += 1;
    const warm = this.kind === 'warmup';
    let xp = 10 + (warm ? 0 : Math.min(this.streak, 5));
    this.index += 1;
    if (this.won && !this.solo) xp += warm ? 20 : this.kind === 'final' ? 150 : 50;
    this.xp += xp;
    return { xp, healed };
  }

  /** A wrong answer. The same kind of question comes back two turns later. */
  miss(): number {
    const { returns, back } = this;
    this.streak = 0;
    this.missed += 1;
    if (!back.has(this.index)) this.missedFirst += 1;
    if (this.hearts !== null) this.hearts -= 1;
    if (returns) {
      const at = Math.min(this.index + 2, this.queue.length);
      this.queue.splice(at, 0, this.stage);
      this.back = new Set([...[...back].map((i) => (i >= at ? i + 1 : i)), at]);
    }
    this.index += 1;
    const xp = this.kind === 'warmup' && this.won && !this.solo ? 20 : 0;
    this.xp += xp;
    return xp;
  }
}

// The arena -----------------------------------------------------------------------------------

/** Seconds the beam takes, and the moment after a right answer. */
export const BEAM = 0.38;
const ADMIRE = 0.55;
const GREMLIN_Y = 30;

export type BattleEvent =
  | { kind: 'fire'; console: number }
  /** The beam arrived, so the answer can be judged. */
  | { kind: 'land'; console: number }
  | { kind: 'ready' }
  | { kind: 'spark'; x: number; y: number };

export class BattleSim {
  w: number;
  h: number;
  x: number;
  facing: -1 | 1 = 1;
  running = false;
  hurt = 0;
  safe = 0;
  /** The middle of each console. */
  consoles: number[] = [];
  /** The console he is running to by himself after an answer was picked, or null. */
  aim: number | null = null;
  beam: { console: number; left: number } | null = null;
  /** Time left to look at a repair. */
  rest = 0;
  sparks: { id: number; x: number; y: number }[] = [];
  gremlinX: number;
  sinceDrop = 9;
  /** Nothing moves and no time counts until the player's first press on a question. */
  started = false;
  ticks = 0;
  events: BattleEvent[] = [];

  /** Seconds between sparks, or 0 for none. */
  private every: number;
  private rng: Rng;
  private speed: number;
  private sparkIn: number;
  private ids = 0;
  private aimX: number;

  constructor(every: number, w: number, h: number, rng: Rng, speed = 1) {
    this.every = every;
    this.w = w;
    this.h = h;
    this.rng = rng;
    this.speed = speed;
    this.sparkIn = every;
    this.x = w / 2 - PLAYER.w / 2;
    this.gremlinX = this.aimX = w * 0.86;
  }

  get floorY(): number {
    return this.h - FLOOR;
  }

  /** The console he is standing at. */
  get near(): number {
    const me = this.x + PLAYER.w / 2;
    return this.consoles.reduce((best, x, i) => (Math.abs(x - me) < Math.abs(this.consoles[best]! - me) ? i : best), 0);
  }

  /** A new question with this many answers. */
  setAnswers(n: number): void {
    this.aim = null;
    this.beam = null;
    this.rest = 0;
    this.sparks = [];
    this.started = false;
    this.consoles = Array.from({ length: n }, () => 0);
    this.place();
  }

  private place(): void {
    const n = this.consoles.length;
    const gap = Math.min(100, (this.w - 24) / n);
    this.consoles = this.consoles.map((_, i) => Math.round(this.w / 2 + (i - (n - 1) / 2) * gap));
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

  /** Run to a console and fire from it. */
  choose(console: number): boolean {
    if (this.beam || this.rest > 0 || console < 0 || console >= this.consoles.length) return false;
    this.aim = console;
    this.started = true;
    return true;
  }

  /** Hold still for a moment, then report ready. */
  admire(): void {
    this.rest = ADMIRE;
  }

  step(input: SimInput): void {
    if (this.beam) {
      this.beam.left -= DT;
      if (this.beam.left <= 0) {
        const { console } = this.beam;
        this.beam = null;
        this.events.push({ kind: 'land', console });
      }
      return;
    }
    if (this.rest > 0) {
      this.rest -= DT;
      if (this.rest <= 0) this.events.push({ kind: 'ready' });
      return;
    }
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
    this.running = false;
    if (this.hurt > 0) return;
    if (input.jumpPressed) return this.fire(this.near);
    // Taking the controls again calls off the run to a picked answer.
    if (input.dir !== 0) this.aim = null;
    let move = input.dir * PLAYER.speed * DT;
    if (this.aim !== null) {
      const gap = this.consoles[this.aim]! - (this.x + PLAYER.w / 2);
      move = clamp(gap, -PLAYER.speed * 1.5 * DT, PLAYER.speed * 1.5 * DT);
      if (Math.abs(gap) < 1) return this.fire(this.aim);
    }
    if (move === 0) return;
    this.running = true;
    this.facing = move < 0 ? -1 : 1;
    this.x = clamp(this.x + move, 0, this.w - PLAYER.w);
  }

  private fire(console: number): void {
    this.aim = null;
    this.beam = { console, left: BEAM };
    this.sparks = [];
    this.events.push({ kind: 'fire', console });
  }

  private moveGremlin(): void {
    const gap = this.aimX - this.gremlinX;
    const move = 80 * this.speed * DT;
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

  /** A spark only makes him stumble. It never costs a heart, because hearts are for chemistry. */
  private moveSparks(): void {
    const top = this.floorY - PLAYER.h;
    this.sparks = this.sparks.filter((s) => {
      s.y += 105 * this.speed * DT;
      const close = clamp(s.x, this.x, this.x + PLAYER.w);
      if (this.safe === 0 && s.y > top - 5 && Math.abs(s.x - close) <= 5) {
        this.hurt = 0.5;
        this.safe = 1.6;
        this.events.push({ kind: 'spark', x: s.x, y: s.y });
        return false;
      }
      return s.y < this.floorY - 6;
    });
  }
}
