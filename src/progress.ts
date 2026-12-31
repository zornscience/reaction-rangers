// What is remembered on this device, and only on this device: XP, collected
// forms, best runs, the chosen coat and goggles, and settings. Nothing is ever
// sent anywhere, and no name is asked for. With storage blocked the game plays
// the same and keeps progress for this visit only.

import { STAGES, formId, type Lang, type Target } from './chem.ts';
import { STORAGE_PREFIX } from './config.ts';
import { REGISTRY, WORLDS, type AnyStageId, type WorldId } from './registry.ts';
import { today, type BossId } from './battle.ts';
import { CLOSET, DEFAULT_PARTNER, PARTNER_CHOICES, isEarned, type Item, type PartnerLook, type Slot, type Wear } from './closet.ts';
import { SCENES, type SceneId } from './story.ts';

const KEY = `${STORAGE_PREFIX}save.v1`;

export interface Best {
  ticks: number;
  splits: number[];
  score: number;
}

/** How well a stage or a boss went, by accuracy only. */
export type Stars = 1 | 2 | 3;

export interface Save {
  xp: number;
  /** Ids of every form built, such as "6-14-0" for carbon-14. */
  forms: string[];
  /** What was collected in the other worlds, by id: "Na:Cl" in Ion Harbor, "2H2+O2>2H2O" on Reaction Ridge. */
  found: Partial<Record<WorldId, string[]>>;
  best: Partial<Record<AnyStageId, Best>>;
  stars: Partial<Record<AnyStageId, Stars>>;
  /** The machines repaired, and the final battle. */
  bosses: Partial<Record<BossId, Stars>>;
  /** The day each stage was last practiced, counted from 1970. */
  played: Partial<Record<AnyStageId, number>>;
  /** Recent mistakes in each stage, so bosses and warm-ups can bring them back. */
  misses: Partial<Record<AnyStageId, number>>;
  /** The scenes of the main story already shown. */
  scenes: SceneId[];
  bestStreak: number;
  coat: string;
  goggles: string;
  lang: Lang | null;
  sound: boolean;
  music: boolean;
  slow: boolean;
  /** The world last chosen on the menu. */
  world: WorldId;
  /** The worlds whose opening scene has been shown. */
  seen: WorldId[];
  /** Cards built with no mistake, as "world/id". The long save code holds them, the short one does not. */
  gold: string[];
  /** The day the last warm-up bonus was earned, counted from 1970. */
  bonusDay: number;
  // The rest stays on this device: no save code holds it.
  /** Right answers and builds in each stage. */
  rights: Partial<Record<AnyStageId, number>>;
  /** The worlds picked for Quick Play. None means a mix of everything played. */
  topics: WorldId[];
  /** The longest run of right answers in Quick Play, and how many times it was played. */
  quickBest: number;
  quicks: number;
  /** The Daily Reaction last played: one letter for each finished round. */
  daily: { day: number; marks: string };
  /** Daily Reactions finished. */
  dailies: number;
  /** What Louie wears, and the closet items already announced. */
  wear: Wear;
  closet: string[];
  partner: PartnerLook;
}

export const emptySave = (): Save => ({
  xp: 0, forms: [], found: {}, best: {}, stars: {}, bosses: {}, played: {}, misses: {}, scenes: [], bestStreak: 0, coat: 'white', goggles: 'cyan', lang: null, sound: false, music: false, slow: false,
  world: 'atom', seen: [], gold: [], bonusDay: 0,
  rights: {}, topics: [], quickBest: 0, quicks: 0, daily: { day: 0, marks: '' }, dailies: 0, wear: {}, closet: [], partner: { ...DEFAULT_PARTNER },
});

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

const knownIds = (list: unknown, known: readonly string[]): string[] =>
  Array.isArray(list) ? [...new Set(list)].filter((f): f is string => typeof f === 'string' && known.includes(f)) : [];

const asObject = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** The part of `v` with a number from 1 to `most` for a known id. */
function numbers<K extends string>(v: unknown, known: readonly K[], most: number): Partial<Record<K, number>> {
  const from = asObject(v);
  return Object.fromEntries(known.flatMap((k) => (count(from[k]) >= 1 ? [[k, Math.min(most, count(from[k]))]] : []))) as Partial<Record<K, number>>;
}

/** The stars a best run is worth, for saves made before there were stars: one miss leaves at least 790 points, two at most 760. */
const starsFor = (score: number): Stars => (score >= 900 ? 3 : score >= 780 ? 2 : 1);

/** Read a save, keeping every part that makes sense and dropping the rest. */
export function parseSave(raw: string | null, day = today()): Save {
  const save = emptySave();
  let v: Partial<Record<keyof Save | 'compounds' | 'harborSeen', unknown>>;
  try {
    v = JSON.parse(raw ?? 'null');
  } catch {
    return save;
  }
  if (!v || typeof v !== 'object') return save;
  save.xp = count(v.xp);
  save.bestStreak = count(v.bestStreak);
  save.forms = knownIds(v.forms, ALL_FORMS.map(formId));
  // Saves made before Reaction Ridge kept Ion Harbor's progress as `compounds` and `harborSeen`.
  const found = { harbor: v.compounds, ...(v.found && typeof v.found === 'object' ? v.found : {}) } as Partial<Record<WorldId, unknown>>;
  for (const w of WORLDS) {
    const list = knownIds(found[w], REGISTRY[w].finds);
    if (list.length) save.found[w] = list;
  }
  save.seen = WORLDS.filter((w) => (Array.isArray(v.seen) && v.seen.includes(w)) || (w === 'harbor' && v.harborSeen === true));
  if (COATS.some((c) => c.id === v.coat && levelFor(save.xp) >= c.level)) save.coat = v.coat as string;
  if (GOGGLES.some((g) => g.id === v.goggles && levelFor(save.xp) >= g.level)) save.goggles = v.goggles as string;
  if (v.lang === 'en' || v.lang === 'es') save.lang = v.lang;
  save.sound = v.sound === true;
  save.music = v.music === true;
  save.slow = v.slow === true;
  save.world = WORLDS.find((w) => w === v.world) ?? 'atom';
  const best = v.best as Partial<Record<AnyStageId, Partial<Best>>> | undefined;
  if (best && typeof best === 'object') {
    for (const { id, pools } of WORLDS.flatMap((w): readonly { id: AnyStageId; pools: readonly unknown[] }[] => REGISTRY[w].stages)) {
      const b = best[id];
      if (!b || !Array.isArray(b.splits) || b.splits.length !== pools.length || !count(b.ticks)) continue;
      save.best[id] = { ticks: count(b.ticks), splits: b.splits.map(count), score: count(b.score) };
    }
  }
  const stages = WORLDS.flatMap((w): AnyStageId[] => REGISTRY[w].stages.map((x) => x.id));
  save.stars = numbers(v.stars, stages, 3) as Save['stars'];
  save.bosses = numbers(v.bosses, [...WORLDS, 'final'], 3) as Save['bosses'];
  save.misses = numbers(v.misses, stages, 99);
  save.played = numbers(v.played, stages, day);
  for (const id of stages) {
    const b = save.best[id];
    if (b) save.stars[id] ??= starsFor(b.score);
    if (save.stars[id]) save.played[id] ??= day;
  }
  save.gold = knownIds(v.gold, WORLDS.flatMap((w) => (w === 'atom' ? save.forms : save.found[w] ?? []).map((id) => `${w}/${id}`)));
  save.bonusDay = Math.min(day, count(v.bonusDay));
  save.scenes = knownIds(v.scenes, SCENES) as SceneId[];
  save.rights = numbers(v.rights, stages, 9999);
  save.topics = knownIds(v.topics, WORLDS) as WorldId[];
  [save.quickBest, save.quicks, save.dailies] = [count(v.quickBest), count(v.quicks), count(v.dailies)];
  const daily = asObject(v.daily);
  if (count(daily.day) && count(daily.day) <= day && typeof daily.marks === 'string' && /^[gyr]{0,5}$/.test(daily.marks)) save.daily = { day: count(daily.day), marks: daily.marks };
  save.closet = knownIds(v.closet, CLOSET.map((i) => i.id));
  const wear = asObject(v.wear);
  for (const i of CLOSET) if (wear[i.slot] === i.id && isEarned(save, i)) save.wear[i.slot] = i.id;
  const partner = asObject(v.partner);
  save.partner.on = partner.on !== false;
  for (const k of ['skin', 'hair', 'shade', 'top'] as const) if (typeof partner[k] === 'number' && count(partner[k]) < PARTNER_CHOICES[k]) save.partner[k] = count(partner[k]);
  // Someone who has already played does not need to be told how it began.
  if (save.xp > 0) {
    if (!save.scenes.includes('opening')) save.scenes.push('opening');
    if (!save.seen.includes('atom')) save.seen.unshift('atom');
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

  /** Forget progress, but keep the language, sound, music and speed settings. */
  reset(): void {
    const { lang, sound, music, slow, world } = this.data;
    this.data = { ...emptySave(), lang, sound, music, slow, world };
    this.save();
  }

  /** Add a form to the collection. True if it is new. */
  collect(t: Target): boolean {
    return this.keep(this.data.forms, formId(t));
  }

  /** Note something collected in another world. True if it is new. */
  find(world: WorldId, id: string): boolean {
    return this.keep((this.data.found[world] ??= []), id);
  }

  /** Turn a card gold: it was built with no mistake. True if it was not gold before. */
  gild(world: WorldId, id: string): boolean {
    return this.keep(this.data.gold, `${world}/${id}`);
  }

  isGold(world: WorldId, id: string): boolean {
    return this.data.gold.includes(`${world}/${id}`);
  }

  /** The first warm-up of a day earns a bonus. A missed day costs nothing. True if it is due now. */
  dailyBonus(day = today()): boolean {
    if (this.data.bonusDay >= day) return false;
    this.data.bonusDay = day;
    this.save();
    return true;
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
    return { from, to, unlocked: COATS_BY_LEVEL.filter((g) => g.level > from && g.level <= to) };
  }

  /** Count a finished run. True if it is the new best time. A slowed run is not timed against full speed. */
  finish(id: AnyStageId, run: Best, timed: boolean, stars: Stars): boolean {
    this.data.stars[id] = Math.max(stars, this.data.stars[id] ?? 0) as Stars;
    this.data.played[id] = today();
    this.data.rights[id] = (this.data.rights[id] ?? 0) + run.splits.length;
    if (stars === 3) this.forgive(id, Math.ceil((this.data.misses[id] ?? 0) / 2));
    const old = this.data.best[id];
    const better = timed && (!old || run.ticks < old.ticks);
    if (better) this.data.best[id] = run;
    this.save();
    return better;
  }

  /** Note mistakes made in a stage. */
  slip(id: AnyStageId, n: number): void {
    if (n > 0) this.data.misses[id] = Math.min(99, (this.data.misses[id] ?? 0) + n);
    this.save();
  }

  /** Take mistakes off the list after right answers. */
  forgive(id: AnyStageId, n: number): void {
    const left = (this.data.misses[id] ?? 0) - n;
    if (left > 0) this.data.misses[id] = left;
    else delete this.data.misses[id];
    this.save();
  }

  /** Note a right answer or a finished build outside a stage run. */
  practiced(id: AnyStageId): void {
    this.data.played[id] = today();
    this.data.rights[id] = (this.data.rights[id] ?? 0) + 1;
    this.save();
  }

  /** Keep the better result against a boss. True if it is the first win. */
  beat(id: BossId, stars: Stars): boolean {
    const old = this.data.bosses[id];
    this.data.bosses[id] = Math.max(stars, old ?? 0) as Stars;
    this.save();
    return !old;
  }

  /** Note that a scene was shown. */
  watch(...ids: SceneId[]): void {
    for (const id of ids) if (!this.data.scenes.includes(id)) this.data.scenes.push(id);
    this.save();
  }

  /** Closet items earned since the last look. Each is announced once. */
  newItems(): Item[] {
    const fresh = CLOSET.filter((i) => !this.data.closet.includes(i.id) && isEarned(this.data, i));
    if (!fresh.length) return fresh;
    this.data.closet.push(...fresh.map((i) => i.id));
    this.save();
    return fresh;
  }

  /** Dress Louie. The same item again takes it off. */
  dress(slot: Slot, id: string): void {
    if (this.data.wear[slot] === id) delete this.data.wear[slot];
    else this.data.wear[slot] = id;
    this.save();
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

/** The place of a coat in this list is part of the save code: only add at the end, and never more than eight. */
export const COATS: readonly Gear[] = [
  gear('coat', 'white', 1, '#ffffff'),
  gear('coat', 'sky', 2, '#8fc4ff'),
  gear('coat', 'gold', 4, '#ffcf4d'),
  gear('coat', 'rose', 6, '#ff8fb4'),
  gear('coat', 'mint', 3, '#8ff0c0'),
  gear('coat', 'violet', 8, '#c3a0ff'),
  gear('coat', 'ember', 10, '#ff9a5c'),
  gear('coat', 'midnight', 13, '#7484e0'),
];

export const COATS_BY_LEVEL: readonly Gear[] = [...COATS].sort((a, b) => a.level - b.level);

// Legacy save-code slots; eyewear is no longer displayed or unlocked.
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
