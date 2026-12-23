import { describe, expect, it } from 'vitest';
import {
  ALL_EQUATIONS, RIDGE_STAGES, STACK_MAX, TYPES, checkBridge, classify, contents, equationHtml, pickEquations, stageEquations, tally, type Equation, type ReactionType,
} from '../src/equations.ts';
import { FONT_CHARS } from '../src/font.ts';
import { DT } from '../src/loop.ts';
import { Progress, emptySave, parseSave } from '../src/progress.ts';
import { REGISTRY, WORLDS } from '../src/registry.ts';
import { RidgeSim } from '../src/ridgeSim.ts';
import { RIDGE, atomTable, explainBridge, explainType } from '../src/ridgeStrings.ts';
import { seeded } from '../src/sim.ts';
import { ridgeInput } from './bot.ts';

const get = (id: string): Equation => ALL_EQUATIONS.find((e) => e.id === id)!;
const plain = (html: string): string => html.replace(/<[^>]+>/g, '');

/** Every atom in a formula, counted by unfolding it, without the game's own reader. */
function atoms(formula: string): Record<string, number> {
  const flat = formula.replace(/\((\w+?)\)(\d+)/g, (_, g: string, n: string) => g.repeat(Number(n)));
  const out: Record<string, number> = {};
  for (const [, s, n] of flat.matchAll(/([A-Z][a-z]?)(\d*)/g)) out[s!] = (out[s!] ?? 0) + Number(n || 1);
  return out;
}
/** True if every element matches, atom by atom. */
function matches(eq: Equation, have: readonly number[]): boolean {
  const total: Record<string, number> = {};
  eq.formulas.forEach((f, i) => Object.entries(atoms(f)).forEach(([s, n]) => (total[s] = (total[s] ?? 0) + (i < eq.left ? 1 : -1) * n * have[i]!)));
  return Object.values(total).every((n) => n === 0);
}
function* stacks(n: number): Generator<number[]> {
  if (n === 0) yield [];
  else for (const rest of stacks(n - 1)) for (let k = 1; k <= STACK_MAX; k++) yield [k, ...rest];
}

// Named by hand from lesson 3.8's five patterns, not by the game's own rule.
const BY_HAND: Record<ReactionType, string[]> = {
  synthesis: ['2H2+O2>2H2O', '2Mg+O2>2MgO', 'N2+3H2>2NH3', '4Al+3O2>2Al2O3', '3Mg+N2>Mg3N2', 'Mg+Cl2>MgCl2'],
  decomposition: ['2H2O2>2H2O+O2', 'CaCO3>CaO+CO2', '2KClO3>2KCl+3O2', '2Al(OH)3>Al2O3+3H2O', '2HgO>2Hg+O2'],
  single: ['Zn+2HCl>ZnCl2+H2', 'Cl2+2NaBr>2NaCl+Br2', '2K+2H2O>2KOH+H2', '2Al+Fe2O3>Al2O3+2Fe', 'Cu+2AgNO3>Cu(NO3)2+2Ag', '2Al+3H2SO4>Al2(SO4)3+3H2'],
  double: ['CaCl2+2NaF>CaF2+2NaCl', 'Pb(NO3)2+2KI>PbI2+2KNO3', 'H2SO4+2NaOH>Na2SO4+2H2O', 'MgO+2HCl>MgCl2+H2O', 'AgNO3+NaCl>AgCl+NaNO3', 'FeS+2HCl>FeCl2+H2S'],
  combustion: ['CH4+2O2>CO2+2H2O', 'C3H8+5O2>3CO2+4H2O', '2C2H2+5O2>4CO2+2H2O', 'C4H8+6O2>4CO2+4H2O'],
};

describe('equations', () => {
  it('has exactly one right answer for every equation, and it is the one stored', () => {
    for (const eq of ALL_EQUATIONS) {
      const right = [...stacks(eq.formulas.length)].filter((have) => matches(eq, have));
      const passed = [...stacks(eq.formulas.length)].filter((have) => checkBridge(eq, have).ok);
      expect(passed, eq.id).toEqual([[...eq.answer]]);
      // Anything else that matches atom by atom is a multiple of the answer.
      for (const have of right) for (const [i, n] of have.entries()) expect(n * eq.answer[0]!, eq.id).toBe(have[0]! * eq.answer[i]!);
      expect(right, eq.id).toContainEqual([...eq.answer]);
    }
  });
  it('reads formulas', () => {
    expect(Object.fromEntries(contents('Al2(SO4)3'))).toEqual({ Al: 2, S: 3, O: 12 });
    expect(Object.fromEntries(contents('Al2(SO4)3', ['SO4']))).toEqual({ Al: 2, SO4: 3 });
    expect(Object.fromEntries(contents('H2SO4', ['SO4']))).toEqual({ H: 2, SO4: 1 });
    expect(Object.fromEntries(contents('KClO3'))).toEqual({ K: 1, Cl: 1, O: 3 });
    expect(Object.fromEntries(contents('NaOH', ['OH']))).toEqual({ Na: 1, OH: 1 });
    for (const eq of ALL_EQUATIONS) for (const f of eq.formulas) expect(Object.fromEntries(contents(f)), f).toEqual(atoms(f));
  });
  it('counts a polyatomic ion as a unit only when it is on both sides, with H and O last', () => {
    expect(get('2AgNO3+MgCl2>2AgCl+Mg(NO3)2').units).toEqual(['Ag', 'NO3', 'Mg', 'Cl']);
    expect(get('2K+2H2O>2KOH+H2').units).toEqual(['K', 'H', 'O']);
    expect(get('CaCO3>CaO+CO2').units).toEqual(['Ca', 'C', 'O']);
    expect(get('H2SO4+2NaOH>Na2SO4+2H2O').units).toEqual(['SO4', 'Na', 'H', 'O']);
    expect(tally(get('C3H8+5O2>3CO2+4H2O'), [1, 5, 3, 4])).toEqual([{ unit: 'C', left: 3, right: 3 }, { unit: 'H', left: 8, right: 8 }, { unit: 'O', left: 10, right: 10 }]);
  });
  it('names the reaction type', () => {
    for (const [type, ids] of Object.entries(BY_HAND)) for (const id of ids) expect(classify(get(id)), id).toBe(type);
    const types = (i: number): Set<ReactionType> => new Set(stageEquations(RIDGE_STAGES[i]!).map(classify));
    expect(types(2)).toEqual(new Set(['combustion', 'synthesis', 'decomposition']));
    for (const i of [0, 1, 2, 3]) expect(types(i).size).toBeGreaterThan(1);
  });
  it('gives five different equations a run and does not fix the place of a type', () => {
    const places = new Set<number>();
    for (let k = 0; k < 40; k++) for (const st of RIDGE_STAGES) {
      const run = pickEquations(st, seeded(k * 31 + 1));
      expect(new Set(run.map((e) => e.id)).size).toBe(5);
      if (st.id === 'burn') run.forEach((e, i) => classify(e) !== 'combustion' && places.add(i));
    }
    expect([...places].sort()).toEqual([1, 2, 3]);
  });
  it('writes a coefficient of 1 as nothing', () => {
    expect(plain(equationHtml(get('CH4+2O2>CO2+2H2O')))).toBe('CH4 + 2O2 → CO2 + 2H2O');
  });
});

describe('the bridge check', () => {
  const water = get('2H2+O2>2H2O');
  it('names the mistake', () => {
    expect(checkBridge(water, [2, 1, 2])).toEqual({ ok: true, off: [] });
    expect(checkBridge(water, [4, 2, 4])).toMatchObject({ mistake: 'notReduced', by: 2 });
    expect(checkBridge(water, [1, 1, 1])).toMatchObject({ mistake: 'untouched', off: ['O'] });
    expect(checkBridge(water, [2, 2, 2])).toMatchObject({ mistake: 'subscripts', off: ['O'] });
    expect(checkBridge(water, [1, 1, 2])).toMatchObject({ mistake: 'almost', off: ['H'] });
    expect(checkBridge(water, [3, 1, 1])).toMatchObject({ mistake: 'unbalanced', off: ['H', 'O'] });
  });
  it('explains every wrong bridge without a gap, and holds the answer back the first time', () => {
    for (const eq of ALL_EQUATIONS) for (const have of stacks(eq.formulas.length)) {
      if (Math.max(...have) > 4) continue;
      const result = checkBridge(eq, have);
      if (result.ok) continue;
      for (const lang of ['en', 'es'] as const) {
        const [early, late] = [explainBridge(eq, have, result, lang, false).join(' '), explainBridge(eq, have, result, lang, true).join(' ')];
        for (const text of [early, late]) if (/undefined|\bNaN\b|null|—|\bión\b/.test(text)) throw new Error(`${eq.id}: ${text}`);
        if (early.includes(equationHtml(eq)) || !late.includes(equationHtml(eq))) throw new Error(eq.id);
      }
    }
    expect(plain(explainBridge(water, [1, 1, 1], checkBridge(water, [1, 1, 1]), 'en', false)[1]!)).toBe('O: left 1 × 2 = 2, right 1 × 1 = 1.');
  });
  it('answers the combustion misconception', () => {
    expect(explainType(get('2Mg+O2>2MgO'), 'combustion', 'en')).toContain('not enough for combustion');
    expect(explainType(get('2Mg+O2>2MgO'), 'single', 'en')).not.toContain('combustion');
    for (const eq of ALL_EQUATIONS) for (const t of TYPES) for (const lang of ['en', 'es'] as const) expect(explainType(eq, t, lang)).not.toMatch(/undefined/);
  });
  it('keeps the counts out of the table while the student counts', () => {
    expect(plain(atomTable(water, [1, 1, 1], true, 'en'))).toContain('2|1');
    expect(plain(atomTable(water, [1, 1, 1], false, 'en'))).not.toMatch(/\d/);
  });
});

describe('the gorge', () => {
  for (const [w, h] of [[480, 270], [300, 230], [300, 340]] as const) {
    it(`lets a careful player finish every bridge at ${w} x ${h}, before the cart`, () => {
      RIDGE_STAGES.forEach((st, k) => {
        for (const eq of stageEquations(st)) {
          const sim = new RidgeSim(st, eq, w, h, seeded(k * 100 + eq.id.length));
          sim.piers.forEach((p, i) => {
            expect(p.x - p.w / 2, eq.id).toBeGreaterThanOrEqual(3);
            expect(p.x + p.w / 2, eq.id).toBeLessThanOrEqual(w - 3);
            const next = sim.piers[i + 1];
            if (next) expect(next.x - next.w / 2 - p.x - p.w / 2, eq.id).toBeGreaterThanOrEqual(10); // room for + and →
          });
          while (!checkBridge(eq, sim.stacks).ok && sim.ticks < 60 * 90) {
            sim.step(ridgeInput(sim, eq));
            sim.events.length = 0;
          }
          expect(checkBridge(eq, sim.stacks).ok, eq.id).toBe(true);
          expect(sim.early, eq.id).toBe(true);
        }
      });
    });
  }
  const still = { dir: 0, jumpHeld: false, jumpPressed: false } as const;
  it('waits for the first press, and the cart for the first plank', () => {
    const sim = new RidgeSim(RIDGE_STAGES[0]!, get('2H2+O2>2H2O'), 480, 270, seeded(1));
    for (let i = 0; i < 100; i++) sim.step(still);
    expect(sim.ticks).toBe(0);
    sim.step({ ...still, dir: 1 });
    for (let i = 0; i < 600; i++) sim.step(still);
    expect([sim.ticks, sim.cart]).toEqual([601, 0]);
    sim.step({ ...still, jumpPressed: true });
    while (sim.early) sim.step(still);
    expect((sim.ticks - 601) * DT).toBeCloseTo(60, 0);
    // The cart waits at the gap. The bridge can still be finished.
    for (let i = 0; i < 600; i++) sim.step(still);
    expect([sim.cart, sim.events.filter((e) => e.kind === 'arrive').length]).toEqual([1, 1]);
  });
  it('starts empty, judges each plank, and clears only the pier that went over', () => {
    const sim = new RidgeSim(RIDGE_STAGES[1]!, get('Zn+2HCl>ZnCl2+H2'), 480, 270, seeded(1));
    expect(sim.stacks).toEqual([0, 0, 0, 0]);
    sim.step({ ...still, dir: 1 });
    sim.rocks = [];
    sim.stacks = [1, 1, 1, 1];
    sim.x = sim.piers[0]!.x - 10;
    sim.step({ ...still, jumpPressed: true });
    expect(sim.judge.overload).toMatchObject({ part: 0 });
    while (sim.judge.overload) sim.step({ ...still, dir: sim.judge.overload.x > sim.x + 10 ? 1 : -1 });
    expect(sim.stacks).toEqual([0, 1, 1, 1]);
    expect(sim.events.filter((e) => ['over', 'cleared'].includes(e.kind)).map((e) => e.kind)).toEqual(['over', 'cleared']);
    sim.stacks = [1, 2, 1, 1];
    for (let i = 0; i < 60; i++) sim.step(still);
    expect(sim.events.at(-1)!.kind).toBe('built');
  });
  it('loses one plank to a rock, and only when it hits', () => {
    const sim = new RidgeSim(RIDGE_STAGES[1]!, get('Zn+2HCl>ZnCl2+H2'), 480, 270, seeded(1));
    sim.started = true;
    sim.stacks = [3, 3, 3, 3];
    const pier = sim.near;
    sim.rocks = [{ id: 1, x: sim.x + 10, y: 150 }, { id: 2, x: sim.x + 60, y: 150 }];
    for (let i = 0; i < 60; i++) sim.step(still);
    expect(sim.stacks.map((n, i) => (i === pier ? n + 1 : n))).toEqual([3, 3, 3, 3]);
  });
});

describe('words and saving', () => {
  it('gives every stage in the game its own id, because saves share one list', () => {
    const ids = WORLDS.flatMap((w) => REGISTRY[w].stages.map((st) => st.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  const flat = (v: unknown, path = ''): [string, string][] => typeof v === 'string' ? [[path, v]] : Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`));
  it('has the same lines and blanks in both languages, in Style Kit wording', () => {
    const [en, es] = [new Map(flat(RIDGE.en)), new Map(flat(RIDGE.es))];
    expect([...es.keys()]).toEqual([...en.keys()]);
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of en) expect(blanks(es.get(k)!), k).toEqual(blanks(v));
    for (const line of [...en.values(), ...es.values()]) expect(line).not.toMatch(/—|\bión\b|\busted\b|ajustar|igualar|reactante|doble sustitución/i);
    for (const lang of ['en', 'es'] as const) for (const key of ['lostPop', 'missPop', 'cartPop'] as const) for (const ch of RIDGE[lang][key]) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
  });
  it('keeps a save made before Reaction Ridge existed, and saves finished bridges', () => {
    const { found: _f, seen: _s, ...rest } = emptySave();
    const old = { ...rest, xp: 320, compounds: ['Na:Cl'], harborSeen: true, world: 'harbor' };
    expect(parseSave(JSON.stringify(old))).toMatchObject({ xp: 320, found: { harbor: ['Na:Cl'] }, seen: ['atom', 'harbor'], world: 'harbor' });
    const box = new Map<string, string>();
    const storage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
    const p = new Progress(storage);
    expect([p.find('ridge', '2H2+O2>2H2O'), p.find('ridge', '2H2+O2>2H2O')]).toEqual([true, false]);
    p.finish('burn', { ticks: 900, splits: [1, 2, 3, 4, 900], score: 5 }, true, 3);
    expect(new Progress(storage).data).toEqual(p.data);
  });
});
