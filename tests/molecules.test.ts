import { describe, expect, it } from 'vitest';
import { FONT_CHARS } from '../src/font.ts';
import { layoutOf } from '../src/forestArt.ts';
import { ForestSim } from '../src/forestSim.ts';
import { FOREST, answerLine, bonusFor, explainForest, factsHtml, nameOf, slotName, slotSign, slotValue, spellings, summary, worked } from '../src/forestStrings.ts';
import {
  ALL_GROWN, ATOMS, COMPOUNDS, FOREST_STAGES, MOLECULES, SHAPES, angleOf, answerFor, atomsOf, checkForest, pickTargets, polarity, pull, shapeOf, slotsFor, stageTargets, target, valence,
  type Compound, type ForestMistake, type ForestStageId, type ForestTarget, type Molecule, type Reason, type Shape,
} from '../src/molecules.ts';
import { DT } from '../src/loop.ts';
import { parseSave, emptySave, Progress } from '../src/progress.ts';
import { REGISTRY, WORLDS } from '../src/registry.ts';
import { seeded } from '../src/sim.ts';
import { forestInput } from './bot.ts';

const LANGS = ['en', 'es'] as const;
const EVERY = FOREST_STAGES.flatMap(stageTargets);
const mol = (id: string): Molecule => MOLECULES.find((m) => m.id === id)!;
const cmp = (id: string): Compound => COMPOUNDS.find((c) => c.id === id)!;
const verdict = (stage: ForestStageId, id: string, vals: number[], to?: 'name' | 'formula'): ForestMistake | 'ok' => checkForest(target(stage, id, to), vals).mistake ?? 'ok';
const plain = (html: string): string => html.replace(/<[^>]+>/g, '');

/** Every atom in a formula, without the game's own reader. */
function atoms(formula: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [, s, n] of formula.matchAll(/([A-Z][a-z]?)(\d*)/g)) out[s!] = (out[s!] ?? 0) + Number(n || 1);
  return out;
}
/** Every setting of the stumps. */
function* settings(t: ForestTarget): Generator<number[]> {
  const slots = slotsFor(t);
  const go = function* (i: number): Generator<number[]> {
    if (i === slots.length) return yield [];
    for (let v = slots[i]!.min; v <= slots[i]!.max; v++) for (const rest of go(i + 1)) yield [v, ...rest];
  };
  yield* go(0);
}
/** A few hundred settings when there are too many to try them all. */
function some(t: ForestTarget, seed: number): number[][] {
  const slots = slotsFor(t);
  const size = slots.reduce((n, s) => n * (s.max - s.min + 1), 1);
  if (size <= 400) return [...settings(t)];
  const rng = seeded(seed);
  const right = answerFor(t);
  // Near the answer as well as far from it, because players are usually near.
  return Array.from({ length: 400 }, (_, k) => slots.map((s, i) => (k % 2 && rng() < 0.7 ? right[i]! : s.min + Math.floor(rng() * (s.max - s.min + 1)))));
}

// From a general chemistry table, by hand. Not from the game's rules.
const VALENCE: Record<string, number> = { H: 1, B: 3, C: 4, Si: 4, N: 5, P: 5, O: 6, S: 6, F: 7, Cl: 7, Br: 7, I: 7 };
const SHAPE_BY_HAND: Record<Shape, string> = {
  linear: 'CO2 CS2 HCN', planar: 'BF3 BCl3 CH2O COCl2', bent: 'H2O H2S OF2 SCl2 SO2 O3', pyramidal: 'NH3 PH3 NF3 PCl3 PF3', tetrahedral: 'CH4 SiH4 CF4 CCl4 SiCl4 CH3F CH3Cl CH2Cl2 CHCl3',
};
// Known from measured dipole moments.
const POLAR = 'HF HCl HBr H2O NH3 OF2 SCl2 NF3 PCl3 SO2 CH3F CH3Cl CH2Cl2 CHCl3 CH2O COCl2'.split(' ');
const NONPOLAR = 'Cl2 N2 O2 CO2 CS2 BF3 BCl3 CH4 SiH4 CCl4 CF4 SiCl4'.split(' ');
const NAMES: Record<string, [string, string]> = {
  CO: ['carbon monoxide', 'monóxido de carbono'], CO2: ['carbon dioxide', 'dióxido de carbono'], SO2: ['sulfur dioxide', 'dióxido de azufre'], SO3: ['sulfur trioxide', 'trióxido de azufre'],
  NO: ['nitrogen monoxide', 'monóxido de nitrógeno'], NO2: ['nitrogen dioxide', 'dióxido de nitrógeno'], CS2: ['carbon disulfide', 'disulfuro de carbono'], CCl4: ['carbon tetrachloride', 'tetracloruro de carbono'],
  CF4: ['carbon tetrafluoride', 'tetrafluoruro de carbono'], PCl3: ['phosphorus trichloride', 'tricloruro de fósforo'], BF3: ['boron trifluoride', 'trifluoruro de boro'], NF3: ['nitrogen trifluoride', 'trifluoruro de nitrógeno'],
  PBr3: ['phosphorus tribromide', 'tribromuro de fósforo'], SCl2: ['sulfur dichloride', 'dicloruro de azufre'], OF2: ['oxygen difluoride', 'difluoruro de oxígeno'], SiCl4: ['silicon tetrachloride', 'tetracloruro de silicio'],
  N2O: ['dinitrogen monoxide', 'monóxido de dinitrógeno'], Cl2O: ['dichlorine monoxide', 'monóxido de dicloro'], N2O3: ['dinitrogen trioxide', 'trióxido de dinitrógeno'], S2Cl2: ['disulfur dichloride', 'dicloruro de diazufre'],
  P4S3: ['tetraphosphorus trisulfide', 'trisulfuro de tetrafósforo'], ICl: ['iodine monochloride', 'monocloruro de yodo'], SF4: ['sulfur tetrafluoride', 'tetrafluoruro de azufre'], SF6: ['sulfur hexafluoride', 'hexafluoruro de azufre'],
  PCl5: ['phosphorus pentachloride', 'pentacloruro de fósforo'], PF5: ['phosphorus pentafluoride', 'pentafluoruro de fósforo'], IF5: ['iodine pentafluoride', 'pentafluoruro de yodo'], IF7: ['iodine heptafluoride', 'heptafluoruro de yodo'],
  N2O4: ['dinitrogen tetroxide', 'tetróxido de dinitrógeno'], N2O5: ['dinitrogen pentoxide', 'pentóxido de dinitrógeno'], P4O10: ['tetraphosphorus decoxide', 'decóxido de tetrafósforo'], P4O6: ['tetraphosphorus hexoxide', 'hexóxido de tetrafósforo'],
  Cl2O7: ['dichlorine heptoxide', 'heptóxido de dicloro'],
};

describe('molecules', () => {
  it('match their formulas, use every valence electron and fill every octet', () => {
    for (const m of MOLECULES) {
      const count: Record<string, number> = {};
      for (const a of atomsOf(m)) count[a] = (count[a] ?? 0) + 1;
      expect(count, m.id).toEqual(atoms(m.id));
      const pairs = m.lone + [...m.bonds, ...m.outerLone].reduce((a, b) => a + b, 0);
      const brought = Object.entries(atoms(m.id)).reduce((s, [a, n]) => s + VALENCE[a]! * n, 0);
      expect([pairs * 2, valence(m)], m.id).toEqual([brought, brought]);
      const has = [m.lone + m.bonds.reduce((a, b) => a + b, 0), ...m.bonds.map((b, i) => b + m.outerLone[i]!)];
      atomsOf(m).forEach((a, i) => expect(has[i]! * 2, `${m.id} ${a}`).toBe(a === 'H' ? 2 : a === 'B' ? 6 : 8)); // boron is stable with 6
    }
  });
  it('have at least twenty targets in every stage, and five different ones in a run', () => {
    for (const st of FOREST_STAGES) {
      expect(new Set(st.pools.flat()).size, st.id).toBeGreaterThanOrEqual(20);
      for (let k = 0; k < 40; k++) {
        const run = pickTargets(st, seeded(k * 13 + 1));
        expect(new Set(run.map((t) => t.id)).size).toBe(5);
        if (st.id === 'covalentNames') expect(run.filter((t) => t.kind === 'covalentNames' && t.to === 'formula')).toHaveLength(2);
      }
    }
  });
  it('have the shape and angle on the chart', () => {
    const seen = Object.entries(SHAPE_BY_HAND).flatMap(([shape, ids]) => ids.split(' ').map((id) => {
      expect(shapeOf(mol(id)), id).toBe(shape);
      return id;
    }));
    expect(new Set(FOREST_STAGES[1]!.pools.flat().filter((id) => !seen.includes(id))).size).toBe(0);
    expect(['CO2', 'BF3', 'SO2', 'CH4', 'NH3', 'H2O'].map((id) => angleOf(mol(id)))).toEqual(['180', '120', 'under120', '109', 'under109', 'under109']);
  });
  it('have the polarity that is measured', () => {
    expect([...POLAR, ...NONPOLAR].sort()).toEqual([...FOREST_STAGES[2]!.pools.flat()].sort());
    for (const id of POLAR) expect(polarity(mol(id)).polar, id).toBe(true);
    for (const id of NONPOLAR) expect(polarity(mol(id)).polar, id).toBe(false);
    const why: Record<Reason, string> = { noPulls: 'CH4', cancel: 'CO2', oneBond: 'HCl', lonePairs: 'H2O', different: 'CH2O' };
    for (const [reason, id] of Object.entries(why)) expect(polarity(mol(id)).reason, id).toBe(reason);
    expect(pull(mol('CH4'), 0)).toEqual({ diff: 0.35, to: 'none' });
    expect(pull(mol('H2O'), 0)).toEqual({ diff: 1.24, to: 'center' });
    expect(pull(mol('CO2'), 0)).toEqual({ diff: 0.89, to: 'outer' });
    // Bonds of 2.0 or more would be ionic, and no difference sits on the 0.5 line.
    for (const m of MOLECULES) m.outer.forEach((_, i) => expect(pull(m, i).diff).toBeLessThan(2));
  });
  it('are named by the rules, in both languages', () => {
    expect(Object.keys(NAMES).sort()).toEqual(COMPOUNDS.map((c) => c.id).sort());
    for (const [id, [en, es]] of Object.entries(NAMES)) expect([nameOf(cmp(id), 'en'), nameOf(cmp(id), 'es')], id).toEqual([en, es]);
    for (const c of COMPOUNDS) for (const lang of LANGS) {
      const list = spellings(c, lang);
      expect(new Set(list).size, list.join()).toBe(4);
      expect(list[0]).toBe(nameOf(c, lang));
    }
    expect(spellings(cmp('N2O4'), 'en')).toEqual(['dinitrogen tetroxide', 'dinitrogen tetraoxide', 'nitrogen tetroxide', 'dinitrogen tetroxygen']);
  });
});

describe('the check', () => {
  it('passes exactly one setting for every target', () => {
    for (const t of EVERY) {
      const right = answerFor(t);
      expect(checkForest(t, right), t.id).toEqual({ ok: true });
      if (t.kind === 'lewis' && t.mol.outer.length > 2) continue; // five to nine stumps: covered below
      const passed = [...settings(t)].filter((v) => checkForest(t, v).ok);
      expect(passed, `${t.kind} ${t.id}`).toEqual([right]);
    }
  });
  it('accepts no other Lewis structure with full octets, except to say it is lopsided', () => {
    // Bonds and lone pairs are searched on their own here: the total and the octets fix the rest.
    for (const st of stageTargets(FOREST_STAGES[0]!)) {
      if (st.kind !== 'lewis') continue;
      const m = st.mol;
      const lop: number[][] = [];
      const orders = m.outer.map(() => [1, 2, 3]).reduce<number[][]>((all, o) => all.flatMap((a) => o.map((x) => [...a, x])), [[]]);
      for (const bonds of orders) {
        const full = (a: string): number => (a === 'H' ? 1 : 4);
        const lone = full(m.center) - bonds.reduce((a, b) => a + b, 0);
        const outer = m.outer.map((a, i) => full(a) - bonds[i]!);
        if (lone < 0 || outer.some((n) => n < 0)) continue;
        if (2 * (lone + [...outer, ...bonds].reduce((a, b) => a + b, 0)) !== valence(m)) continue;
        const vals = slotsFor(st).map(({ part, i }) => (part === 'center' ? lone : part === 'bond' ? bonds[i]! : outer[i]!));
        const result = checkForest(st, vals);
        if (!result.ok) {
          expect(result.mistake).toBe('lopsided');
          lop.push(bonds);
        }
      }
      expect(lop, m.id).toEqual(['CO2', 'CS2'].includes(m.id) ? [[1, 3], [3, 1]] : []);
    }
  });
  it('names the mistake', () => {
    // Water: H, bond, O, bond, H.
    expect(verdict('lewis', 'H2O', [0, 1, 2, 1, 0])).toBe('ok');
    expect(verdict('lewis', 'H2O', [0, 1, 2, 0, 0])).toBe('noBond');
    expect(verdict('lewis', 'H2O', [1, 1, 1, 1, 0])).toBe('hydrogen');
    expect(verdict('lewis', 'H2O', [0, 1, 1, 1, 0])).toBe('tooFew');
    expect(verdict('lewis', 'H2O', [0, 1, 3, 1, 0])).toBe('tooMany');
    expect(verdict('lewis', 'CO2', [3, 1, 0, 1, 3])).toBe('centerShort');
    expect(verdict('lewis', 'CO2', [1, 3, 0, 1, 3])).toBe('lopsided');
    expect(verdict('lewis', 'O2', [3, 1, 2])).toBe('atomShort');
    expect(verdict('lewis', 'O2', [3, 2, 1])).toBe('atomOver');
    // The mistake this world is for: water without its lone pairs is not linear.
    expect(verdict('shapes', 'H2O', [2, 0, 1])).toBe('ignoredLone');
    expect(verdict('shapes', 'H2O', [2, 2, 1])).toBe('loneShape');
    expect(verdict('shapes', 'H2O', [2, 2, 4])).toBe('electronShape');
    expect(verdict('shapes', 'NH3', [3, 1, 2])).toBe('loneShape');
    expect(verdict('shapes', 'CO2', [4, 0, 4])).toBe('multiple');
    expect(verdict('shapes', 'PCl3', [3, 3, 5])).toBe('outerLone');
    expect(verdict('shapes', 'NH3', [4, 1, 5])).toBe('loneAsBond');
    expect(verdict('shapes', 'CH4', [4, 0, 2])).toBe('shape');
    expect(verdict('shapes', 'CH4', [4, 0, 0])).toBe('noShape');
    expect(verdict('polarity', 'CO2', [1, 1, 2])).toBe('cancel');
    expect(verdict('polarity', 'CO2', [1, 0, 1])).toBe('missedPull');
    expect(verdict('polarity', 'H2O', [1, 1, 2])).toBe('backwards');
    expect(verdict('polarity', 'H2O', [2, 2, 1])).toBe('lonePairs');
    expect(verdict('polarity', 'H2O', [2, 2, 0])).toBe('noVerdict');
    expect(verdict('polarity', 'CH4', [2, 0, 0, 0, 1])).toBe('smallDifference');
    expect(verdict('polarity', 'CH4', [0, 0, 0, 0, 2])).toBe('noPulls');
    expect(verdict('polarity', 'HCl', [1, 1])).toBe('oneBond');
    expect(verdict('polarity', 'CH3F', [0, 1, 0, 0, 1])).toBe('different');
    expect(verdict('covalentNames', 'CO2', [1, 2])).toBe('monoFirst');
    expect(verdict('covalentNames', 'CO', [0, 0])).toBe('noSecond');
    expect(verdict('covalentNames', 'N2O4', [0, 4])).toBe('missedFirst');
    expect(verdict('covalentNames', 'N2O4', [0, 2])).toBe('reduced');
    expect(verdict('covalentNames', 'N2O4', [1, 2], 'formula')).toBe('reduced');
    expect(verdict('covalentNames', 'P4S3', [3, 4], 'formula')).toBe('swapped');
    expect(verdict('covalentNames', 'SF6', [0, 5])).toBe('count');
  });
  it('explains every wrong setting without a gap, and holds the answer back the first time', () => {
    const seen = new Set<string>();
    EVERY.forEach((t, k) => {
      for (const vals of some(t, k + 1)) {
        const result = checkForest(t, vals);
        if (result.ok) continue;
        seen.add(result.mistake!);
        for (const lang of LANGS) {
          const [early, late] = [explainForest(t, vals, result, lang, false).join(' '), explainForest(t, vals, result, lang, true).join(' ')];
          for (const text of [early, late, summary(t, vals, slotsFor(t), lang)]) if (/undefined|\bNaN\b|null|—|\{\w|\bión\b/.test(text)) throw new Error(`${t.kind} ${t.id} ${vals}: ${text}`);
          const answer = worked(t, lang).join(' ');
          if (early.includes(answer) || !late.includes(answer)) throw new Error(`${t.kind} ${t.id}`);
          if (t.kind === 'lewis' && plain(early).includes(String(valence(t.mol))) && !['centerShort', 'atomShort', 'atomOver', 'hydrogen'].includes(result.mistake!)) throw new Error(`${t.id} gives its total away: ${early}`);
        }
      }
    });
    // Every sentence written for a mistake can really be reached.
    expect(Object.keys(FOREST.en.mistakes).filter((m) => !seen.has(m))).toEqual([]);
  });
  it('writes the working', () => {
    expect(worked(target('lewis', 'CO2'), 'en')).toEqual(['C 4 + O 6 + O 6 = 16 valence electrons.', 'Bonds: C=O, C=O. Lone pairs: C 0, O 2, O 2.']);
    expect(worked(target('shapes', 'NH3'), 'es')).toEqual(['Grupos enlazantes del N: 3. Pares libres: 1. Por eso la forma es piramidal trigonal.']);
    expect(worked(target('polarity', 'CH3F'), 'en').slice(0, 2)).toEqual(['C–H: 2.55 − 2.20 = 0.35, too small to pull.', 'C–F: 3.98 − 2.55 = 1.43, so F pulls.']);
  });
  it('asks a bonus question with one right option', () => {
    EVERY.forEach((t, k) => {
      for (const lang of LANGS) {
        const b = bonusFor(t, lang, seeded(k + 1));
        expect(new Set(b.options).size, t.id).toBe(b.options.length);
        expect(b.options.length, t.id).toBeGreaterThanOrEqual(3);
        expect(b.options[b.right], t.id).toBeDefined();
        expect([b.ask, b.why, answerLine(t, lang), ...b.options].join(' ')).not.toMatch(/undefined|NaN|\{\w|—/);
      }
    });
    const spelled = bonusFor(target('covalentNames', 'P4O10'), 'es', seeded(3));
    expect(spelled.options[spelled.right]).toBe('decóxido de tetrafósforo');
    const count = bonusFor(target('covalentNames', 'P4O10', 'formula'), 'en', seeded(3));
    expect(count.options[count.right]).toBe('14');
  });
  it('shows facts a student could look up, and not the answer', () => {
    expect(plain(factsHtml(target('lewis', 'H2O'), [0, 0, 0, 0, 0], 'en'))).toBe('Valence e⁻O 6H 1Placed 0');
    expect(plain(factsHtml(target('polarity', 'CO2'), [0, 0, 0], 'en'))).toBe('C 2.55O 3.44C–O 0.89');
    expect(plain(factsHtml(target('shapes', 'H2O'), [0, 0, 0], 'en'))).not.toMatch(/\d/);
  });
});

describe('the clearing', () => {
  const still = { dir: 0, jumpHeld: false, jumpPressed: false } as const;
  for (const [w, h] of [[480, 270], [300, 230], [300, 340]] as const) {
    it(`lets a careful player finish every molecule at ${w} x ${h}, before sundown`, () => {
      FOREST_STAGES.forEach((st, k) => {
        stageTargets(st).forEach((t, n) => {
          const sim = new ForestSim(st, t, w, h, seeded(k * 100 + n));
          sim.stumps.forEach((x, i) => {
            expect(x, t.id).toBeGreaterThanOrEqual(10);
            expect(x, t.id).toBeLessThanOrEqual(w - 10);
            if (i) expect(x - sim.stumps[i - 1]!, t.id).toBeGreaterThanOrEqual(30);
          });
          while (!checkForest(t, sim.vals).ok && sim.ticks < 60 * 90) {
            sim.step(forestInput(sim, t));
            sim.events.length = 0;
          }
          expect(checkForest(t, sim.vals).ok, t.id).toBe(true);
          expect(sim.early, t.id).toBe(true);
          if (t.kind === 'covalentNames') return;
          // Atoms never touch, and stay clear of the leaves and of Mr. Zorn.
          for (const shape of [null, ...SHAPES]) {
            const at = layoutOf(t.mol, shape, w, h - 24);
            const all = [at.center, ...at.outer];
            all.forEach(([x, y], i) => {
              expect(y, `${t.id} ${shape}`).toBeGreaterThanOrEqual(34);
              expect(y, `${t.id} ${shape}`).toBeLessThanOrEqual(h - 24 - 62);
              if (shape === null || shape === shapeOf(t.mol)) all.slice(0, i).forEach(([a, b]) => expect(Math.hypot(a - x, b - y), `${t.id} ${shape} ${w}x${h}`).toBeGreaterThan(20));
            });
          }
        });
      });
    });
  }
  it('waits for the first press, and the sun for the first piece', () => {
    const sim = new ForestSim(FOREST_STAGES[0]!, target('lewis', 'H2O'), 480, 270, seeded(1));
    for (let i = 0; i < 100; i++) sim.step(still);
    expect(sim.ticks).toBe(0);
    sim.step({ ...still, dir: 1 });
    for (let i = 0; i < 600; i++) sim.step(still);
    expect([sim.ticks, sim.day]).toEqual([601, 0]);
    sim.step({ ...still, jumpPressed: true });
    while (sim.early) sim.step(still);
    expect((sim.ticks - 601) * DT).toBeCloseTo(70, 0);
    for (let i = 0; i < 600; i++) sim.step(still);
    expect(sim.events.filter((e) => e.kind === 'dusk')).toHaveLength(1);
  });
  it('keeps placing while the button is held, stops when full, and never turns a dial by itself', () => {
    const sim = new ForestSim(FOREST_STAGES[0]!, target('lewis', 'Cl2'), 480, 270, seeded(1));
    sim.step({ ...still, jumpHeld: true, jumpPressed: true });
    for (let i = 0; i < 60 * 4; i++) sim.step({ ...still, jumpHeld: true });
    expect(sim.vals).toEqual([0, 3, 0]);
    expect(sim.events.some((e) => e.kind === 'full')).toBe(false);
    for (let i = 0; i < 3; i++) expect(sim.take(1)).toBe(true);
    expect(sim.take(1)).toBe(false);
    const dial = new ForestSim(FOREST_STAGES[1]!, target('shapes', 'H2O'), 480, 270, seeded(1));
    dial.x = dial.stumps[2]! - 10;
    dial.step({ ...still, jumpHeld: true, jumpPressed: true });
    for (let i = 0; i < 100; i++) dial.step({ ...still, jumpHeld: true });
    expect(dial.vals[2]).toBe(1);
    expect([dial.take(2), dial.vals[2], dial.take(2), dial.vals[2]]).toEqual([true, 0, true, 5]);
  });
  it('loses one step to a burr, and only when it hits', () => {
    const sim = new ForestSim(FOREST_STAGES[3]!, target('covalentNames', 'P4O10'), 480, 270, seeded(1));
    sim.started = true;
    sim.vals = [4, 10];
    const i = sim.near;
    sim.burrs = [{ id: 1, x: sim.x + 10, y: 150 }, { id: 2, x: sim.x + 60, y: 150 }];
    for (let k = 0; k < 60; k++) sim.step(still);
    expect(sim.vals).toEqual([4, 10].map((v, k) => (k === i ? v - 1 : v)));
  });
});

describe('words and saving', () => {
  const flat = (v: unknown, path = ''): [string, string][] => typeof v === 'string' ? [[path, v]] : Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`));
  it('has the same lines and blanks in both languages, in Style Kit wording', () => {
    const [en, es] = [new Map(flat(FOREST.en)), new Map(flat(FOREST.es))];
    expect([...es.keys()]).toEqual([...en.keys()]);
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of en) expect(blanks(es.get(k)!), k).toEqual(blanks(v));
    for (const line of [...en.values(), ...es.values()]) expect(line).not.toMatch(/—|\bión\b|\busted\b|par solitario|no enlazante/i);
    for (const lang of LANGS) for (const key of ['fullPop', 'lostPop', 'missPop', 'duskPop'] as const) for (const ch of FOREST[lang][key]) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
    for (const ch of Object.keys(ATOMS).join('')) expect(FONT_CHARS, ch).toContain(ch);
  });
  it('labels every stump in both languages', () => {
    for (const t of EVERY) for (const lang of LANGS) for (const s of slotsFor(t)) for (let v = s.min; v <= s.max; v++) {
      const text = [slotName(t, s, lang), slotValue(t, s, v, lang), slotSign(t, s, v, lang)].join(' ');
      expect(text).not.toMatch(/undefined|\{/);
    }
  });
  it('keeps old saves, saves grown molecules, and shares no stage id', () => {
    const ids = WORLDS.flatMap((w) => REGISTRY[w].stages.map((st) => st.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(ALL_GROWN.map((g) => g.id)).size).toBe(ALL_GROWN.length);
    const old = { ...emptySave(), xp: 90, found: { ridge: ['2H2+O2>2H2O'] }, seen: ['ridge'], world: 'ridge' };
    expect(parseSave(JSON.stringify(old))).toEqual({ ...old, scenes: ['opening'], seen: ['atom', 'ridge'] });
    const box = new Map<string, string>();
    const storage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
    const p = new Progress(storage);
    expect([p.find('forest', 'H2O'), p.find('forest', 'H2O')]).toEqual([true, false]);
    p.finish('covalentNames', { ticks: 900, splits: [1, 2, 3, 4, 900], score: 5 }, true, 3);
    expect(new Progress(storage).data).toEqual(p.data);
  });
});
