// The foot of the tower: Mr. Zorn, a row of stations he can stand at, the
// electrons he sends up, and the Gremlin's sparks. Runs in fixed 1/60 s steps
// and knows nothing about the page.

import {
  SIDES, atom, fillUp, housed, placeDots, roomsFor, scramble, valence, type Config, type HeightsStage, type HeightsStageId, type Room, type Sub, type Target,
} from './electrons.ts';
import { DT } from './loop.ts';
import { FLOOR, PLAYER, clamp, type SimInput } from './sim.ts';

const GREMLIN_Y = 30;
/** Seconds one electron takes to go up. */
export const SEND = 0.14;
/** Holding the button sends more after this many seconds, in the shorthand stage. */
const HOLD = 0.3;
/** Most electrons one tube can hold. More than any sublevel takes, so seven in 2p is a mistake the student can make. */
export const TUBE_MAX = 12;
/** The tubes of the shorthand stage by energy level. Which one fills first is for the student to know. */
export const TUBES: readonly Sub[] = ['1s', '2s', '2p', '3s', '3p', '3d', '4s'];

export interface Station {
  x: number;
  w: number;
}

export interface Bolt {
  id: number;
  x: number;
  y: number;
}

export type HeightsEvent =
  /** `slot` is a room, a tube or a side of the symbol. */
  | { kind: 'send'; slot: number; x: number; y: number }
  | { kind: 'full'; x: number; y: number }
  | { kind: 'grab' | 'put'; x: number; y: number }
  | { kind: 'spark'; lost: boolean; x: number; y: number };

export class HeightsSim {
  w: number;
  h: number;
  x: number;
  facing: -1 | 1 = 1;
  running = false;
  hurt = 0;
  safe = 0;
  readonly mode: HeightsStageId;
  stations: Station[] = [];
  /** The rooms of the tower, in the orbital stage only. */
  rooms: Room[] = [];
  /** Electrons in each room, tube or side. */
  slots: number[] = [];
  /** Electrons that were there from the start and stay. */
  base: number[] = [];
  /** Trend stage: the atoms as they stand, and the place of the one he is holding. */
  order: string[] = [];
  held: number | null = null;
  bolts: Bolt[] = [];
  /** Time left until the electron he sent arrives, and where it goes. */
  sending = 0;
  sentTo = -1;
  gremlinX: number;
  sinceDrop = 9;
  /** Nothing moves and no time counts until the player's first press. */
  started = false;
  ticks = 0;
  events: HeightsEvent[] = [];

  private stage: HeightsStage;
  private rng: () => number;
  private speed: number;
  private heldFor = 0;
  private boltIn = 0;
  private aimX: number;
  private ids = 0;

  constructor(stage: HeightsStage, target: Target, w: number, h: number, rng: () => number, speed = 1) {
    this.stage = stage;
    this.mode = stage.id;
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

  /** The station he is standing at. */
  get near(): number {
    const me = this.x + PLAYER.w / 2;
    return this.stations.reduce((best, p, i) => (Math.abs(p.x - me) < Math.abs(this.stations[best]!.x - me) ? i : best), 0);
  }

  /** The tubes as a configuration. */
  get config(): Config {
    return Object.fromEntries(TUBES.map((s, i) => [s, this.slots[i]!]));
  }

  setTarget(t: Target): void {
    const { z } = atom(t.atoms[0]!);
    this.rooms = this.mode === 'orbitals' ? roomsFor(z) : [];
    this.base = this.mode === 'orbitals' ? housed(this.rooms, t.core) : (this.mode === 'shorthand' ? TUBES : SIDES).map(() => 0);
    this.slots = [...this.base];
    this.order = this.mode === 'trends' ? scramble(t, this.rng) : [];
    this.held = null;
    this.bolts = [];
    this.sending = 0;
    this.sentTo = -1;
    this.started = false;
    this.boltIn = this.stage.spark * 0.8;
    this.place();
  }

  private place(): void {
    const { w } = this;
    const wide = w > 400;
    if (this.mode === 'orbitals') {
      const box = wide ? 30 : 24;
      const [inside, between] = [2, wide ? 26 : 13];
      const cols = Math.max(...this.rooms.map((r) => r.col)) + 1;
      const xs = Array.from({ length: cols }, (_, c) => c * (box + inside) + (c > 0 ? between : 0) + (c > 3 ? between : 0) + box / 2);
      const left = Math.round((w - xs[cols - 1]! - box / 2) / 2);
      this.stations = xs.map((x) => ({ x: left + x, w: box }));
      return;
    }
    const [n, most] = this.mode === 'shorthand' ? [TUBES.length, 52] : this.mode === 'valence' ? [4, 92] : [this.order.length, 84];
    const pitch = Math.min(most, (w - 20) / n);
    this.stations = Array.from({ length: n }, (_, i) => ({ x: Math.round(w / 2 + (i - (n - 1) / 2) * pitch), w: Math.round(Math.min(pitch - 6, 54)) }));
  }

  resize(w: number, h: number): void {
    const scale = w / this.w;
    this.w = w;
    this.h = h;
    this.x = clamp(this.x * scale, 0, w - PLAYER.w);
    this.gremlinX *= scale;
    this.aimX *= scale;
    for (const b of this.bolts) b.x *= scale;
    this.place();
  }

  /** Where the next electron from a station goes, or null when there is no space. A full room sends it one level up. */
  slotFor(station: number): number | null {
    if (this.mode === 'orbitals') {
      const i = this.rooms.findIndex((r, k) => r.col === station && this.slots[k]! < 2);
      return i < 0 ? null : i;
    }
    return this.slots[station]! < (this.mode === 'shorthand' ? TUBE_MAX : 2) ? station : null;
  }

  /** The electron that comes back from a station: the last one up. */
  private lastAt(station: number): number {
    if (this.mode !== 'orbitals') return this.slots[station]! > this.base[station]! ? station : -1;
    return this.rooms.reduce((last, r, k) => (r.col === station && this.slots[k]! > this.base[k]! ? k : last), -1);
  }

  get canTake(): boolean {
    return this.mode !== 'trends' && this.lastAt(this.near) >= 0;
  }

  /** Bring one electron back from the station he is at. Costs nothing. */
  take(): boolean {
    if (this.mode === 'trends') return false;
    const i = this.lastAt(this.near);
    if (i < 0) return false;
    this.slots[i]! -= 1;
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
    this.moveBolts();
  }

  private movePlayer(input: SimInput): void {
    this.hurt = Math.max(0, this.hurt - DT);
    this.safe = Math.max(0, this.safe - DT);
    this.sending = Math.max(0, this.sending - DT);
    this.heldFor = input.jumpHeld ? this.heldFor + DT : 0;
    const again = this.mode === 'shorthand' && this.heldFor > HOLD && input.dir === 0;
    if ((input.jumpPressed || again) && this.sending === 0 && this.hurt === 0) this.act();
    const dir = this.hurt > 0 || this.sending > 0 ? 0 : input.dir;
    this.running = dir !== 0;
    if (dir !== 0) this.facing = dir;
    this.x = clamp(this.x + dir * PLAYER.speed * DT, 0, this.w - PLAYER.w);
  }

  private act(): void {
    const { near } = this;
    const { x } = this.stations[near]!;
    const y = this.floorY - 60;
    if (this.mode === 'trends') {
      if (this.held === null) {
        this.held = near;
        this.events.push({ kind: 'grab', x, y });
      } else {
        const { order, held } = this;
        [order[held], order[near]] = [order[near]!, order[held]!];
        this.held = null;
        this.events.push({ kind: 'put', x, y });
      }
      return;
    }
    const slot = this.slotFor(near);
    if (slot === null) {
      if (this.heldFor <= HOLD) this.events.push({ kind: 'full', x, y });
      return;
    }
    this.slots[slot]! += 1;
    this.sending = SEND;
    this.sentTo = slot;
    this.events.push({ kind: 'send', slot, x, y });
  }

  private moveGremlin(): void {
    const gap = this.aimX - this.gremlinX;
    const move = 70 * this.speed * DT;
    if (Math.abs(gap) <= move) {
      this.gremlinX = this.aimX;
      this.aimX = 28 + this.rng() * (this.w - 56);
    } else this.gremlinX += Math.sign(gap) * move;
    if (this.stage.spark <= 0) return;
    this.boltIn -= DT;
    if (this.boltIn <= 0) {
      this.bolts.push({ id: ++this.ids, x: this.gremlinX, y: GREMLIN_Y + 14 });
      this.sinceDrop = 0;
      this.boltIn += this.stage.spark / this.speed;
    }
  }

  /** A spark that hits him sends one electron back, or swaps two atoms. */
  private moveBolts(): void {
    const top = this.floorY - PLAYER.h;
    this.bolts = this.bolts.filter((b) => {
      b.y += 105 * this.speed * DT;
      const close = clamp(b.x, this.x, this.x + PLAYER.w);
      if (this.safe === 0 && b.y > top - 5 && Math.abs(b.x - close) <= 5) {
        this.hurt = 0.35;
        this.safe = 1.3;
        this.events.push({ kind: 'spark', lost: this.jolt(), x: b.x, y: b.y });
        return false;
      }
      return b.y < this.floorY - 6;
    });
  }

  private jolt(): boolean {
    if (this.mode !== 'trends') return this.take();
    this.held = null;
    const { near, order } = this;
    const other = near === 0 ? 1 : near - 1;
    [order[near], order[other]] = [order[other]!, order[near]!];
    return true;
  }
}

/** Electrons in each slot when the target is right. */
export function solution(sim: HeightsSim, t: Target): number[] {
  const a = atom(t.atoms[0]!);
  if (sim.mode === 'trends') return [];
  if (sim.mode === 'orbitals') return housed(sim.rooms, a.z);
  if (sim.mode === 'valence') return placeDots(valence(a));
  const config = fillUp(a.z);
  return TUBES.map((s) => config[s] ?? 0);
}
