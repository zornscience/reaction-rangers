// How solid each skill is, what is in Louie's closet and how it is earned, and
// the next small goal. All of it comes from the save on this device. No drawing.

import { ALL_STAGES, isRestored, needsTuneUp, stagesOf, today } from './battle.ts';
import { levelFor, xpFor, type Save } from './progress.ts';
import { WORLDS, type AnyStageId, type WorldId } from './registry.ts';

// Skills ----------------------------------------------------------------------------

export type Skill = 'new' | 'shaky' | 'solid';

/** Solid takes practice without a pile of recent mistakes, and it fades after three weeks away. */
export function skillOf(save: Save, stage: AnyStageId, day = today()): Skill {
  if (save.played[stage] === undefined) return 'new';
  const practiced = (save.rights[stage] ?? 0) >= 4 || (save.stars[stage] ?? 0) >= 2;
  return practiced && (save.misses[stage] ?? 0) <= 1 && !needsTuneUp(save, stage, day) ? 'solid' : 'shaky';
}

/** The skills to fix first: most recent mistakes at the top. */
export const missedStages = (save: Save): AnyStageId[] =>
  ALL_STAGES.filter((s) => (save.misses[s] ?? 0) > 0).sort((a, b) => save.misses[b]! - save.misses[a]!).slice(0, 5);

// Louie's closet ------------------------------------------------------------------------

export type Slot = 'bandana' | 'goggles' | 'trail';
export type Counted = 'rights' | 'gold' | 'dailies' | 'quicks' | 'bosses';
export interface Item {
  id: string;
  slot: Slot;
  need: Counted;
  n: number;
  /** Main color, light and dark. */
  colors: readonly [string, string, string];
}

const item = (slot: Slot, id: string, need: Counted, n: number, ...colors: [string, string, string]): Item => ({ id, slot, need, n, colors });
export const CLOSET: readonly Item[] = [
  item('bandana', 'red', 'rights', 10, '#d8404a', '#ff8d86', '#7d1c30'),
  item('bandana', 'teal', 'gold', 5, '#1f9a94', '#7be0d2', '#0f5558'),
  item('bandana', 'violet', 'dailies', 1, '#8a55d0', '#c9a2ff', '#4a2a80'),
  item('bandana', 'hazard', 'bosses', 2, '#f2b01e', '#ffe585', '#2a2430'),
  item('goggles', 'clear', 'rights', 40, '#bfe8ff', '#ffffff', '#4a5a78'),
  item('goggles', 'amber', 'quicks', 5, '#ffb22e', '#fff0bd', '#7a4608'),
  item('goggles', 'welding', 'gold', 25, '#2f8f5a', '#a6f0c0', '#20242e'),
  item('trail', 'bubbles', 'quicks', 2, '#8fe0ff', '#ffffff', '#3f8fc0'),
  item('trail', 'sparks', 'rights', 100, '#ffcf3f', '#fff6c8', '#d8782a'),
  item('trail', 'leaves', 'dailies', 5, '#6cc06a', '#c6f0a4', '#2f6e40'),
];

export type Wear = Partial<Record<Slot, string>>;

export function tally(save: Save, what: Counted): number {
  switch (what) {
    // A stage cleared before answers were counted is worth the five builds it took.
    case 'rights': return ALL_STAGES.reduce((n, s) => n + Math.max(save.rights[s] ?? 0, save.stars[s] ? 5 : 0), 0);
    case 'gold': return save.gold.length;
    case 'dailies': return save.dailies;
    case 'quicks': return save.quicks;
    case 'bosses': return Object.keys(save.bosses).length;
  }
}

export const isEarned = (save: Save, i: Item): boolean => tally(save, i.need) >= i.n;

// The next small goal --------------------------------------------------------------------------

export type Goal =
  | { kind: 'item'; item: Item; left: number }
  | { kind: 'level'; level: number; left: number }
  | { kind: 'world'; world: WorldId; stage: AnyStageId | null };

/** Whatever is closest to done. */
export function nextGoal(save: Save): Goal {
  const level = levelFor(save.xp);
  const [from, to] = [xpFor(level), xpFor(level + 1)];
  const all: [number, Goal][] = [[(to - save.xp) / (to - from), { kind: 'level', level: level + 1, left: to - save.xp }]];
  for (const i of CLOSET) {
    const left = i.n - tally(save, i.need);
    if (left > 0) all.push([left / i.n, { kind: 'item', item: i, left }]);
  }
  for (const world of WORLDS) {
    if (isRestored(save, world)) continue;
    const bare = stagesOf(world).filter((s) => !save.stars[s]);
    const left = bare.length + (save.bosses[world] ? 0 : 1);
    if (left === 1) all.push([0.15, { kind: 'world', world, stage: bare[0] ?? null }]);
  }
  return all.reduce((a, b) => (b[0] < a[0] ? b : a))[1];
}

// The lab partner -------------------------------------------------------------------------------

/** Places in the lists of partner.ts. Every partner wears the same white lab coat. */
export interface PartnerLook {
  on: boolean;
  skin: number;
  hair: number;
  shade: number;
  top: number;
}
export const PARTNER_CHOICES = { skin: 6, hair: 6, shade: 6, top: 6 } as const;
export const DEFAULT_PARTNER: PartnerLook = { on: true, skin: 3, hair: 1, shade: 0, top: 1 };
