// The chemistry of Electron Heights: filling order, orbital diagrams, shorthand
// notation, valence electrons and periodic trends, with the check for each and
// the mistake behind a wrong one. No drawing and no sentences.

import { ELEMENTS, type Lang } from './chem.ts';
import { shuffle } from './ionic.ts';

// Elements ------------------------------------------------------------------

export interface Atom {
  z: number;
  symbol: string;
  name: Record<Lang, string>;
  period: number;
  /** 1 to 18. */
  group: number;
}

const more: readonly [number, string, string, string, number, number][] = [
  [21, 'Sc', 'scandium', 'escandio', 4, 3], [22, 'Ti', 'titanium', 'titanio', 4, 4], [23, 'V', 'vanadium', 'vanadio', 4, 5],
  [24, 'Cr', 'chromium', 'cromo', 4, 6], [25, 'Mn', 'manganese', 'manganeso', 4, 7], [26, 'Fe', 'iron', 'hierro', 4, 8],
  [27, 'Co', 'cobalt', 'cobalto', 4, 9], [28, 'Ni', 'nickel', 'níquel', 4, 10], [29, 'Cu', 'copper', 'cobre', 4, 11],
  [30, 'Zn', 'zinc', 'zinc', 4, 12], [31, 'Ga', 'gallium', 'galio', 4, 13], [32, 'Ge', 'germanium', 'germanio', 4, 14],
  [33, 'As', 'arsenic', 'arsénico', 4, 15], [34, 'Se', 'selenium', 'selenio', 4, 16], [35, 'Br', 'bromine', 'bromo', 4, 17],
  [36, 'Kr', 'krypton', 'kriptón', 4, 18], [37, 'Rb', 'rubidium', 'rubidio', 5, 1], [38, 'Sr', 'strontium', 'estroncio', 5, 2],
  [49, 'In', 'indium', 'indio', 5, 13], [50, 'Sn', 'tin', 'estaño', 5, 14], [51, 'Sb', 'antimony', 'antimonio', 5, 15],
  [52, 'Te', 'tellurium', 'telurio', 5, 16], [53, 'I', 'iodine', 'yodo', 5, 17], [54, 'Xe', 'xenon', 'xenón', 5, 18],
  [55, 'Cs', 'cesium', 'cesio', 6, 1], [56, 'Ba', 'barium', 'bario', 6, 2],
];

/** Every element this world uses. The first twenty come from Atom City's table. */
export const ATOMS: readonly Atom[] = [
  ...ELEMENTS.map((e) => ({ z: e.z, symbol: e.symbol, name: e.name, period: e.row, group: e.col < 2 ? e.col + 1 : e.col + 11 })),
  ...more.map(([z, symbol, en, es, period, group]) => ({ z, symbol, name: { en, es }, period, group })),
];
const bySymbol = new Map(ATOMS.map((a) => [a.symbol, a]));
export const atom = (symbol: string): Atom => bySymbol.get(symbol)!;
export const atomOf = (z: number): Atom => ATOMS.find((a) => a.z === z)!;

/** Main-group elements only. Helium is the one that breaks the group rule. */
export const valence = (a: Atom): number => (a.symbol === 'He' ? 2 : a.group > 12 ? a.group - 10 : a.group);

// Filling order ---------------------------------------------------------------

export type Sub = '1s' | '2s' | '2p' | '3s' | '3p' | '3d' | '4s' | '4p';
/** Lowest energy first: 4s fills before 3d. */
export const ORDER: readonly Sub[] = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p'];
export const level = (sub: Sub): number => Number(sub[0]);
export const orbitals = (sub: Sub): number => ({ s: 1, p: 3, d: 5 })[sub[1] as 's' | 'p' | 'd'];
export const holds = (sub: Sub): number => orbitals(sub) * 2;
export type Config = Partial<Record<Sub, number>>;

/** Electrons in each sublevel. Chromium and copper are exceptions, so the game never asks for them. */
export function fillUp(z: number): Config {
  const out: Config = {};
  let left = z;
  for (const sub of ORDER) {
    if (left === 0) break;
    out[sub] = Math.min(left, holds(sub));
    left -= out[sub]!;
  }
  return out;
}

/** The electrons of one sublevel spread over its orbitals: one in each first, then pairs. */
export function spread(sub: Sub, n: number): number[] {
  const k = orbitals(sub);
  return Array.from({ length: k }, (_, i) => (n > i ? 1 : 0) + (n > k + i ? 1 : 0));
}

const total = (c: Config): number => Object.values(c).reduce((a, b) => a + b, 0);

export type FillMistake =
  | { mistake: 'over'; sub: Sub }
  | { mistake: 'order'; open: Sub; later: Sub }
  | { mistake: 'hund'; sub: Sub }
  | { mistake: 'many' | 'few'; have: number };
export type Checked<M> = { ok: true } | ({ ok: false } & M);

/** Check the numbers in a configuration: no sublevel over its limit, lowest energy first, right total. */
export function checkConfig(z: number, have: Config): Checked<FillMistake> {
  const over = ORDER.find((s) => (have[s] ?? 0) > holds(s));
  if (over) return { ok: false, mistake: 'over', sub: over };
  const at = ORDER.findIndex((s) => (have[s] ?? 0) < holds(s));
  const later = ORDER.slice(at + 1).find((s) => (have[s] ?? 0) > 0);
  if (at >= 0 && later) return { ok: false, mistake: 'order', open: ORDER[at]!, later };
  const n = total(have);
  return n === z ? { ok: true } : { ok: false, mistake: n > z ? 'many' : 'few', have: n };
}

export interface Room {
  sub: Sub;
  /** The column of the tower: 0 is s, 1 to 3 are p, 4 to 8 are d. */
  col: number;
}

/** The rooms of the tower. The low tower has levels 1 to 3 without 3d. */
export function roomsFor(z: number): Room[] {
  const subs: Sub[] = z > 18 ? ['1s', '2s', '2p', '3s', '3p', '3d', '4s', '4p'] : ['1s', '2s', '2p', '3s', '3p'];
  return subs.flatMap((sub) => Array.from({ length: orbitals(sub) }, (_, i) => ({ sub, col: (sub[1] === 's' ? 0 : sub[1] === 'p' ? 1 : 4) + i })));
}

/** Electrons in each room when the first `z` are where they belong. */
export function housed(rooms: readonly Room[], z: number): number[] {
  const config = fillUp(z);
  const seen: Partial<Record<Sub, number>> = {};
  return rooms.map(({ sub }) => spread(sub, config[sub] ?? 0)[(seen[sub] = (seen[sub] ?? -1) + 1)]!);
}

/** Check an orbital diagram. Which room of a sublevel is used first does not matter. */
export function checkRooms(z: number, rooms: readonly Room[], have: readonly number[]): Checked<FillMistake> {
  const config: Config = {};
  rooms.forEach((r, i) => (config[r.sub] = (config[r.sub] ?? 0) + have[i]!));
  for (const sub of ORDER) {
    const inside = have.filter((_, i) => rooms[i]!.sub === sub);
    if (inside.includes(2) && inside.includes(0)) return { ok: false, mistake: 'hund', sub };
  }
  return checkConfig(z, config);
}

// Valence electrons -----------------------------------------------------------

/** The four sides of a symbol, in the order of the switches. */
export const SIDES = ['left', 'top', 'bottom', 'right'] as const;

/** The highest level of an atom, with the electrons in each of its sublevels. */
export function outer(z: number): Config {
  const config = fillUp(z);
  const top = Math.max(...(Object.keys(config) as Sub[]).map(level));
  return Object.fromEntries(Object.entries(config).filter(([s]) => level(s as Sub) === top));
}

export type DotMistake = { mistake: 'part' | 'many' | 'few' | 'pairs'; have: number };

export function checkDots(a: Atom, dots: readonly number[]): Checked<DotMistake> {
  const have = dots.reduce((x, y) => x + y, 0);
  const want = valence(a);
  if (have !== want) {
    // Two s electrons and the rest p: stopping at either one is counting part of the level.
    const mistake = want > 2 && (have === want - 2 || have === 2) ? 'part' : have > want ? 'many' : 'few';
    return { ok: false, mistake, have };
  }
  return dots.includes(2) && dots.includes(0) ? { ok: false, mistake: 'pairs', have } : { ok: true };
}

// Trends ----------------------------------------------------------------------

export type Trend = 'radius' | 'energy' | 'reactivity';
export type TrendMistake = { mistake: 'reversed' | 'swapped'; pair: [string, string] };

/** `pair` is two neighbours that stand the wrong way round. */
export function checkOrder(answer: readonly string[], have: readonly string[]): Checked<TrendMistake> {
  const at = have.map((s) => answer.indexOf(s));
  const wrong = at.findIndex((p, i) => i > 0 && p < at[i - 1]!);
  if (wrong < 0) return { ok: true };
  const reversed = at.length > 2 && at.every((p, i) => i === 0 || p === at[i - 1]! - 1);
  return { ok: false, mistake: reversed ? 'reversed' : 'swapped', pair: [have[wrong - 1]!, have[wrong]!] };
}

/** Atomic radius in pm and first ionization energy in kJ/mol, as listed in the periodic trends lessons. */
const LESSON: Partial<Record<Trend, Record<string, number>>> = {
  radius: { Li: 152, Na: 186, K: 227, Rb: 248, Cs: 265, Mg: 160, Al: 143, Si: 117, P: 110, S: 104, Cl: 99, C: 77, F: 72 },
  energy: { Li: 520, Be: 899, B: 801, C: 1086, N: 1402, O: 1314, F: 1681, Ne: 2081, Na: 496, Mg: 738, Al: 578, K: 419, Rb: 403, Cs: 376 },
};
/** The measured values for a set, only when the lessons give all of them. */
export function measured(t: Target): number[] | null {
  const list = t.atoms.map((s) => LESSON[t.trend!]?.[s]);
  return list.every((v) => v !== undefined) ? (list as number[]) : null;
}

// Stages ----------------------------------------------------------------------

export type HeightsStageId = 'orbitals' | 'shorthand' | 'valence' | 'trends';

export interface Target {
  id: string;
  /** The atom, or for a trend every atom in the right order, lowest first. */
  atoms: string[];
  /** Electrons that are already in their rooms: the noble gas core. */
  core: number;
  /** What the valence stage shows about the atom. */
  clue?: 'config' | 'group';
  trend?: Trend;
}

export interface HeightsStage {
  id: HeightsStageId;
  /** Seconds between the Gremlin's sparks. 0 for none. */
  spark: number;
  pools: readonly (readonly Target[])[];
}

const one = (symbols: string, extra: Partial<Target> = {}): Target[] => symbols.split(' ').map((s) => ({ id: s, atoms: [s], core: 0, ...extra }));
/** "Na<K<Rb" */
const line = (trend: Trend, sets: string): Target[] => sets.split(' ').map((s) => ({ id: `${trend}:${s}`, atoms: s.split('<'), core: 0, trend }));

// Cr and Cu are left out of the first two stages: they break the filling order.
const D_BLOCK = 'Sc Ti V Mn Fe Co Ni Zn';
// Sets that would meet an exception to the ionization energy trend (Be and B, N
// and O, Mg and Al, P and S) are left out. A test checks every set.
export const HEIGHTS_STAGES: readonly HeightsStage[] = [
  { id: 'orbitals', spark: 0, pools: [
    one('Li Be B C'), one('N O F Ne'), one('Na Mg Al Si', { core: 10 }), one('P S Cl Ar', { core: 10 }), one(`K Ca ${D_BLOCK}`, { core: 18 }),
  ] },
  { id: 'shorthand', spark: 7, pools: [one('H Li Be B C'), one('N O F Ne'), one('Na Mg Al Si P'), one('S Cl Ar K Ca'), one(D_BLOCK)] },
  { id: 'valence', spark: 6, pools: [
    one('Li B C N O F', { clue: 'config' }), one('Na Mg Al Si P S Cl', { clue: 'group' }), one('Ne Si P S Cl Ar K Ca', { clue: 'config' }),
    one('Rb Sr In Sn Sb Te I Xe', { clue: 'group' }), one('Ga Ge As Se Br Kr', { clue: 'config' }),
  ] },
  { id: 'trends', spark: 7, pools: [
    line('radius', 'Li<Na<K Na<K<Rb K<Rb<Cs F<Cl<Br Cl<Br<I O<S<Se'),
    line('radius', 'F<C<Li Cl<Si<Na Cl<Al<Mg S<Al<Na O<C<Be Br<Ge<K'),
    line('energy', 'K<Na<Li Rb<K<Na Cs<Rb<K Br<Cl<F Li<C<F Na<Si<Cl K<Ge<Br Mg<P<Ar'),
    line('reactivity', 'Li<Na<K Na<K<Rb K<Rb<Cs Br<Cl<F I<Br<Cl Mg<Ca<Sr Al<Mg<Na'),
    [...line('radius', 'Li<Na<K<Rb F<Cl<Br<I Cl<Si<Mg<Na F<N<C<Li'), ...line('energy', 'Rb<K<Na<Li I<Br<Cl<F Na<Mg<S<Cl Li<B<C<F'), ...line('reactivity', 'Li<Na<K<Rb I<Br<Cl<F')],
  ] },
];

export const stageTargets = (s: HeightsStage): Target[] => s.pools.flat();
/** What can be collected: every element that has been housed, listed by symbol. */
export const TENANTS: readonly { id: string }[] = ATOMS.filter((a) => HEIGHTS_STAGES.some((s) => s.pools.some((p) => p.some((t) => t.atoms.includes(a.symbol))))).map((a) => ({ id: a.symbol }));

/** One target from each pool, with no element asked for twice. */
export function pickTargets(stage: HeightsStage, rng: () => number): Target[] {
  const out: Target[] = [];
  for (const pool of stage.pools) out.push(shuffle(pool, rng).find((t) => !out.some((o) => o.id === t.id))!);
  return out;
}

/** The atoms of a trend question, never in the right order to begin with. */
export function scramble(t: Target, rng: () => number): string[] {
  for (;;) {
    const list = shuffle(t.atoms, rng);
    if (!checkOrder(t.atoms, list).ok) return list;
  }
}

// Written forms, as HTML ----------------------------------------------------------

export const subHtml = (sub: Sub, n: number): string => `${sub}<sup>${n}</sup>`;

/** "1s² 2s² 2p⁴", in filling order as the lesson writes it. */
export function configHtml(z: number): string {
  const config = fillUp(z);
  return `<span class="config">${ORDER.filter((s) => config[s]).map((s) => subHtml(s, config[s]!)).join(' ')}</span>`;
}

/** Boxes and arrows for the electrons in each orbital of some sublevels. */
export const boxesHtml = (rows: readonly (readonly [Sub, readonly number[]])[]): string => `<span class="boxes">${rows.map(([sub, rooms]) =>
  `<span><i>${rooms.map((n) => `<b>${n > 0 ? '↑' : ''}${n > 1 ? '↓' : ''}</b>`).join('')}</i><small>${sub}</small></span>`).join('')}</span>`;

/** The orbital diagram of an atom, without the noble gas core that was there from the start. */
export function diagramHtml(z: number, core: number): string {
  const [all, inner] = [fillUp(z), fillUp(core)];
  return boxesHtml(ORDER.filter((s) => all[s] && !inner[s]).map((s) => [s, spread(s, all[s]!)] as const));
}

/** A Lewis dot symbol. */
export function dotsHtml(symbol: string, dots: readonly number[]): string {
  return `<span class="lewis"><b>${symbol}</b>${SIDES.map((side, i) => `<i class="${side}">${'<u></u>'.repeat(dots[i]!)}</i>`).join('')}</span>`;
}

/** Dots for a count: one on each side before any pair. */
export const placeDots = (n: number): number[] => SIDES.map((_, i) => (n > i ? 1 : 0) + (n > i + 4 ? 1 : 0));

export const orderHtml = (list: readonly string[]): string => `<span class="order">${list.join(' &lt; ')}</span>`;
