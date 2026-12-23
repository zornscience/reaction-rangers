// Progress as a code to copy or photograph, for a cleared Chromebook or another
// device. The short code has 28 letters and numbers: stars, machines, XP, outfit
// and longest streak. The long one adds every card and is meant to be pasted.
// Once a card is gold, the long code also says which ones are.
// Neither holds a name or a date. Best times stay on the device.
//
// The order of everything below is part of the format. Adding or moving a stage,
// a world or a card needs a new version number, or old codes would be misread.

import { formId } from './chem.ts';
import { ALL_STAGES, today, type BossId } from './battle.ts';
import { ALL_FORMS, COATS, GOGGLES, levelFor, type Progress, type Save, type Stars } from './progress.ts';
import { REGISTRY, WORLDS } from './registry.ts';

/** No I, L, O or U, so nothing is mistaken for 1 or 0. */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const SHORT = 1;
const LONG = 2;
/** The long code, and after the cards which of them are gold. */
const GOLD = 3;
const XP_BITS = 16;
const CHECK_BITS = 16;
export const SHORT_LENGTH = 28;

export const CODE_BOSSES: readonly BossId[] = [...WORLDS, 'final'];
/** Every card that can be collected, in the order of the long code. */
export const CODE_CARDS: readonly { world: (typeof WORLDS)[number]; id: string }[] = [
  ...ALL_FORMS.map((f) => ({ world: 'atom' as const, id: formId(f) })),
  ...WORLDS.flatMap((world) => REGISTRY[world].finds.map((id) => ({ world, id }))),
];

export interface Loaded {
  stars: Save['stars'];
  bosses: Save['bosses'];
  xp: number;
  coat: string;
  goggles: string;
  bestStreak: number;
  cards: typeof CODE_CARDS;
  gold: typeof CODE_CARDS;
}

/** A 16-bit checksum (CRC-16), so a mistyped letter is caught. */
function checksum(bits: readonly number[]): number {
  let crc = 0xffff;
  for (const b of bits) crc = (((crc >> 15) & 1) ^ b ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  return crc;
}

const toBits = (n: number, size: number): number[] => Array.from({ length: size }, (_, i) => (n >> (size - 1 - i)) & 1);

export function makeCode(save: Save, withCards = false): string {
  const bits: number[] = [];
  const put = (n: number, size: number): void => void bits.push(...toBits(Math.min(n, 2 ** size - 1), size));
  const withGold = withCards && save.gold.length > 0;
  put(withGold ? GOLD : withCards ? LONG : SHORT, 4);
  for (const s of ALL_STAGES) put(save.stars[s] ?? 0, 2);
  for (const b of CODE_BOSSES) put(save.bosses[b] ?? 0, 2);
  put(save.xp, XP_BITS);
  put(Math.max(0, COATS.findIndex((g) => g.id === save.coat)), 3);
  put(Math.max(0, GOGGLES.findIndex((g) => g.id === save.goggles)), 3);
  put(save.bestStreak, 6);
  if (withCards) {
    for (const { world, id } of CODE_CARDS) put(Number((world === 'atom' ? save.forms : save.found[world])?.includes(id) ?? false), 1);
    if (withGold) for (const { world, id } of CODE_CARDS) put(Number(save.gold.includes(`${world}/${id}`)), 1);
    while ((bits.length + CHECK_BITS) % 5) bits.push(0);
  }
  bits.push(...toBits(checksum(bits), CHECK_BITS));
  let code = '';
  for (let i = 0; i < bits.length; i += 5) code += LETTERS[bits.slice(i, i + 5).reduce((n, b) => n * 2 + b, 0)];
  return code.match(/.{1,4}/g)!.join('-');
}

/** Read a code however it was typed. Null if it is not a code or has a mistake in it. */
export function readCode(text: string): Loaded | null {
  const letters = text.toUpperCase().replace(/[\s\-–—.]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  if (letters.length < SHORT_LENGTH || [...letters].some((c) => !LETTERS.includes(c))) return null;
  const all = [...letters].flatMap((c) => toBits(LETTERS.indexOf(c), 5));
  const bits = all.slice(0, -CHECK_BITS);
  let at = 0;
  const take = (size: number): number => {
    let n = 0;
    for (let i = 0; i < size; i++) n = n * 2 + (bits[at++] ?? 0);
    return n;
  };
  const kind = take(4);
  const long = (lists: number): number => Math.ceil((bitsBeforeCards() + lists * CODE_CARDS.length + CHECK_BITS) / 5);
  if (letters.length !== (kind === SHORT ? SHORT_LENGTH : kind === LONG ? long(1) : kind === GOLD ? long(2) : -1)) return null;
  if (checksum(bits) !== all.slice(-CHECK_BITS).reduce((n, b) => n * 2 + b, 0)) return null;
  const read = <K extends string>(ids: readonly K[]): Partial<Record<K, Stars>> =>
    Object.fromEntries(ids.map((id) => [id, take(2)] as const).filter(([, n]) => n > 0)) as Partial<Record<K, Stars>>;
  const stars = read(ALL_STAGES);
  const bosses = read(CODE_BOSSES);
  const xp = take(XP_BITS);
  const coat = COATS[take(3)]?.id ?? 'white';
  const goggles = GOGGLES[take(3)]?.id ?? 'cyan';
  const bestStreak = take(6);
  const list = (): typeof CODE_CARDS => CODE_CARDS.filter(() => take(1) === 1);
  const cards = kind === SHORT ? [] : list();
  return { stars, bosses, xp, coat, goggles, bestStreak, cards, gold: kind === GOLD ? list() : [] };
}
const bitsBeforeCards = (): number => 4 + 2 * (ALL_STAGES.length + CODE_BOSSES.length) + XP_BITS + 3 + 3 + 6;

/** Add a code's progress to what is here. The better result of each kind stays, so nothing is lost. */
export function mergeCode(progress: Progress, code: Loaded, day = today()): void {
  const d = progress.data;
  const fresh = d.xp === 0;
  for (const [into, from] of [[d.stars, code.stars], [d.bosses, code.bosses]] as Record<string, number>[][]) {
    for (const [id, n] of Object.entries(from!)) into![id] = Math.max(n, into![id] ?? 0);
  }
  for (const id of ALL_STAGES) if (code.stars[id]) d.played[id] ??= day;
  d.xp = Math.max(d.xp, code.xp);
  d.bestStreak = Math.max(d.bestStreak, code.bestStreak);
  for (const { world, id } of code.cards) {
    const list = world === 'atom' ? d.forms : (d.found[world] ??= []);
    if (!list.includes(id)) list.push(id);
  }
  for (const { world, id } of code.gold) if (code.cards.some((c) => c.world === world && c.id === id)) progress.gild(world, id);
  // The outfit only changes on a device where nobody has picked one yet.
  const level = levelFor(d.xp);
  if (fresh && COATS.some((g) => g.id === code.coat && g.level <= level)) d.coat = code.coat;
  if (fresh && GOGGLES.some((g) => g.id === code.goggles && g.level <= level)) d.goggles = code.goggles;
  if (d.xp > 0) {
    if (!d.seen.includes('atom')) d.seen.push('atom');
    progress.watch('opening');
  }
  progress.save();
}
