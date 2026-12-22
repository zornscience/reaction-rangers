// What is remembered on this device, and only on this device: XP, collected
// forms, best runs, the chosen coat and goggles, and settings. Nothing is ever
// sent anywhere, and no name is asked for. With storage blocked the game plays
// the same and keeps progress for this visit only.

import { STAGES, formId, type Lang, type StageId, type Target } from './chem.ts';
import { STORAGE_PREFIX } from './config.ts';
import { ALL_COMPOUNDS, HARBOR_STAGES, type Compound, type HarborStageId } from './ionic.ts';

const KEY = `${STORAGE_PREFIX}save.v1`;

export type WorldId = 'atom' | 'harbor';
export type AnyStageId = StageId | HarborStageId;

export interface Best {
  ticks: number;
  splits: number[];
  score: number;
}

export interface Save {
  xp: number;
  /** Ids of every form built, such as "6-14-0" for carbon-14. */
  forms: string[];
  /** Ids of every compound whose crate was opened, such as "Na:Cl". */
  compounds: string[];
  best: Partial<Record<AnyStageId, Best>>;
  bestStreak: number;
  coat: string;
  goggles: string;
  lang: Lang | null;
  sound: boolean;
  slow: boolean;
  /** The world last chosen on the menu. */
  world: WorldId;
  /** The Ion Harbor opening has been shown. */
  harborSeen: boolean;
}

export const emptySave = (): Save => ({
  xp: 0, forms: [], compounds: [], best: {}, bestStreak: 0, coat: 'white', goggles: 'cyan', lang: null, sound: false, slow: false,
  world: 'atom', harborSeen: false,
});

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

const knownIds = (list: unknown, known: readonly string[]): string[] =>
  Array.isArray(list) ? [...new Set(list)].filter((f): f is string => typeof f === 'string' && known.includes(f)) : [];

/** Read a save, keeping every part that makes sense and dropping the rest. */
export function parseSave(raw: string | null): Save {
  const save = emptySave();
  let v: Partial<Record<keyof Save, unknown>>;
  try {
    v = JSON.parse(raw ?? 'null');
  } catch {
    return save;
  }
  if (!v || typeof v !== 'object') return save;
  save.xp = count(v.xp);
  save.bestStreak = count(v.bestStreak);
  save.forms = knownIds(v.forms, ALL_FORMS.map(formId));
  save.compounds = knownIds(v.compounds, ALL_COMPOUNDS.map((c) => c.id));
  if (COATS.some((c) => c.id === v.coat && levelFor(save.xp) >= c.level)) save.coat = v.coat as string;
  if (GOGGLES.some((g) => g.id === v.goggles && levelFor(save.xp) >= g.level)) save.goggles = v.goggles as string;
  if (v.lang === 'en' || v.lang === 'es') save.lang = v.lang;
  save.sound = v.sound === true;
  save.slow = v.slow === true;
  if (v.world === 'harbor') save.world = v.world;
  save.harborSeen = v.harborSeen === true;
  const best = v.best as Partial<Record<AnyStageId, Partial<Best>>> | undefined;
  if (best && typeof best === 'object') {
    for (const { id, pools } of [...STAGES, ...HARBOR_STAGES]) {
      const b = best[id];
      if (!b || !Array.isArray(b.splits) || b.splits.length !== pools.length || !count(b.ticks)) continue;
      save.best[id] = { ticks: count(b.ticks), splits: b.splits.map(count), score: count(b.score) };
    }
  }
  return save;
}

export class Progress {
  data: Save;
  /** False once a write has failed. */
  persistent = true;
  private storage: StorageLike | null;

  constructor(storage: StorageLike | null) {
    this.storage = storage;
    let raw: string | null = null;
    try {
      raw = storage?.getItem(KEY) ?? null;
    } catch {
      this.persistent = false;
    }
    if (!storage) this.persistent = false;
    this.data = parseSave(raw);
  }

  save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      this.persistent = false;
    }
  }

  /** Forget progress, but keep the language, sound and speed settings. */
  reset(): void {
    const { lang, sound, slow, world } = this.data;
    this.data = { ...emptySave(), lang, sound, slow, world };
    this.save();
  }

  /** Add a form to the collection. True if it is new. */
  collect(t: Target): boolean {
    return this.keep(this.data.forms, formId(t));
  }

  /** Note an opened crate. True if its compound is new. */
  open(c: Compound): boolean {
    return this.keep(this.data.compounds, c.id);
  }

  private keep(list: string[], id: string): boolean {
    if (list.includes(id)) return false;
    list.push(id);
    this.save();
    return true;
  }

  /** Add XP. Returns what the new level unlocked. */
  addXp(xp: number): { from: number; to: number; unlocked: Gear[] } {
    const from = levelFor(this.data.xp);
    this.data.xp += xp;
    const to = levelFor(this.data.xp);
    this.save();
    return { from, to, unlocked: [...COATS, ...GOGGLES].filter((g) => g.level > from && g.level <= to) };
  }

  /** Count a finished run. True if it is the new best time. A slowed run is not timed against full speed. */
  finish(id: AnyStageId, run: Best, timed: boolean): boolean {
    const old = this.data.best[id];
    const better = timed && (!old || run.ticks < old.ticks);
    if (better) this.data.best[id] = run;
    this.save();
    return better;
  }

  streak(n: number): void {
    this.data.bestStreak = Math.max(this.data.bestStreak, n);
  }
}

/** Total XP needed to reach a level: 0, 100, 250, 450, 700, 1000, ... */
export const xpFor = (level: number): number => 25 * (level - 1) * (level + 2);

export function levelFor(xp: number): number {
  let level = 1;
  while (xp >= xpFor(level + 1)) level += 1;
  return level;
}

export interface Gear {
  id: string;
  kind: 'coat' | 'goggles';
  level: number;
  /** Coat: the colour white cloth takes. Goggles: lens, highlight, shade. */
  colors: readonly string[];
}

const gear = (kind: Gear['kind'], id: string, level: number, ...colors: string[]): Gear => ({ id, kind, level, colors });

export const COATS: readonly Gear[] = [
  gear('coat', 'white', 1, '#ffffff'),
  gear('coat', 'sky', 2, '#8fc4ff'),
  gear('coat', 'gold', 4, '#ffcf4d'),
  gear('coat', 'rose', 6, '#ff8fb4'),
];

export const GOGGLES: readonly Gear[] = [
  gear('goggles', 'cyan', 1, '#a8cdf2', '#e3f0ff', '#7294c6'),
  gear('goggles', 'amber', 3, '#ffb22e', '#fff0bd', '#b46a08'),
  gear('goggles', 'lime', 5, '#a4e83a', '#efffc9', '#5d9414'),
  gear('goggles', 'red', 7, '#ff5a4a', '#ffd2ca', '#a31f17'),
];

/** Every form the four stages can ask for, once each. */
export const ALL_FORMS: readonly Target[] = [
  ...new Map(STAGES.flatMap((s) => s.pools.flat()).map((t) => [formId(t), t])).values(),
].sort((a, b) => a.z - b.z || a.a - b.a || a.charge - b.charge);
