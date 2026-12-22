// Reaction Sorter's rules, for any topic. A tray holds a few cards, every card
// belongs at one gate, and the whole tray is checked at once. What the cards and
// gates mean is up to the world: Spark Station's are in redox.ts.

import { shuffle } from './ionic.ts';

/** The most cards on a tray and the most gates. The buttons and the arena have room for four. */
export const TRAY_MAX = 4;

export interface SortCard {
  id: string;
  /** The gate it belongs at: one of the tray's `gates`. */
  gate: string;
}

export interface Tray<C extends SortCard = SortCard> {
  /** Gate ids, from left to right. */
  gates: readonly string[];
  cards: readonly C[];
  /** Ids to put in the collection once the tray is right. */
  finds: readonly string[];
}

/** What every sorting stage has. A world adds its id and its pools. */
export interface SorterStageBase {
  /** Seconds between the Gremlin's sparks, or 0 for none. */
  spark: number;
}

/** Where each card was sent, as a gate id, or null while it is unsorted. */
export type Placed = readonly (string | null)[];

export interface TrayResult {
  ok: boolean;
  /** Places on the tray of the cards at a wrong gate. */
  wrong: readonly number[];
  /** Places of the cards still to sort. A tray with any cannot be checked. */
  unsorted: readonly number[];
}

export function checkTray(tray: Tray, placed: Placed): TrayResult {
  const unsorted = tray.cards.flatMap((_, i) => (placed[i] ? [] : [i]));
  const wrong = tray.cards.flatMap((c, i) => (placed[i] && placed[i] !== c.gate ? [i] : []));
  return { ok: !unsorted.length && !wrong.length, wrong, unsorted };
}

/**
 * Draw cards for a tray. At least two gates are always needed, and each gate is
 * as likely as the next one however many cards the pool has for it, so sending
 * everything to one gate never works. Ids in `used` are skipped, then added to.
 */
export function drawCards<C extends SortCard>(pool: readonly C[], size: number, rng: () => number, used: Set<string>): C[] {
  const fresh = shuffle(pool.filter((c) => !used.has(c.id)), rng);
  const gates = shuffle([...new Set(fresh.map((c) => c.gate))], rng);
  const out: C[] = [];
  for (let i = 0; out.length < size && fresh.length; i++) {
    const gate = i < 2 ? gates[i] : gates[Math.floor(rng() * gates.length)];
    const at = Math.max(0, fresh.findIndex((c) => c.gate === gate));
    out.push(...fresh.splice(at, 1));
  }
  for (const c of out) used.add(c.id);
  return shuffle(out, rng);
}
