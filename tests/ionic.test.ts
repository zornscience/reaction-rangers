import { describe, expect, it } from 'vitest';
import { FONT_CHARS } from '../src/font.ts';
import { HarborSim } from '../src/harborSim.ts';
import { HARBOR, balance, explainCargo, explainLabel } from '../src/harborStrings.ts';
import {
  ALL_COMPOUNDS, HARBOR_STAGES, IONS, checkCargo, compoundName, formulaOf, labels, lookalikes, pickCompounds, ratio, stageCompounds, type Cargo, type Compound,
} from '../src/ionic.ts';
import { DT } from '../src/loop.ts';
import { ALL_FORMS, Progress, emptySave, parseSave } from '../src/progress.ts';
import { seeded } from '../src/sim.ts';
import { harborInput } from './bot.ts';

const get = (id: string): Compound => ALL_COMPOUNDS.find((c) => c.id === id)!;
const plain = (html: string): string => html.replace(/<[^>]+>/g, '');
const load = (c: string, a: number, x: string, b: number): Cargo => ({ cation: { ion: IONS.get(c)!, n: a }, anion: { ion: IONS.get(x)!, n: b } });

// Typed out by hand from the lessons and a table of ions, not worked out by the game's own rule.
const FORMULAS: Record<string, [string, string, string]> = {
  'Na:Cl': ['NaCl', 'sodium chloride', 'cloruro de sodio'],
  'Mg:O': ['MgO', 'magnesium oxide', 'óxido de magnesio'],
  'Al:N': ['AlN', 'aluminum nitride', 'nitruro de aluminio'],
  'Mg:Cl': ['MgCl2', 'magnesium chloride', 'cloruro de magnesio'],
  'Na:O': ['Na2O', 'sodium oxide', 'óxido de sodio'],
  'K:P': ['K3P', 'potassium phosphide', 'fosfuro de potasio'],
  'Al:Cl': ['AlCl3', 'aluminum chloride', 'cloruro de aluminio'],
  'Al:O': ['Al2O3', 'aluminum oxide', 'óxido de aluminio'],
  'Ca:N': ['Ca3N2', 'calcium nitride', 'nitruro de calcio'],
  'Na:OH': ['NaOH', 'sodium hydroxide', 'hidróxido de sodio'],
  'Ca:OH': ['Ca(OH)2', 'calcium hydroxide', 'hidróxido de calcio'],
  'Na:SO4': ['Na2SO4', 'sodium sulfate', 'sulfato de sodio'],
  'NH4:SO4': ['(NH4)2SO4', 'ammonium sulfate', 'sulfato de amonio'],
  'NH4:PO4': ['(NH4)3PO4', 'ammonium phosphate', 'fosfato de amonio'],
  'Al:SO4': ['Al2(SO4)3', 'aluminum sulfate', 'sulfato de aluminio'],
  'Ca:PO4': ['Ca3(PO4)2', 'calcium phosphate', 'fosfato de calcio'],
  'Mg:C2H3O2': ['Mg(C2H3O2)2', 'magnesium acetate', 'acetato de magnesio'],
  'Fe2:Cl': ['FeCl2', 'iron(II) chloride', 'cloruro de hierro(II)'],
  'Fe3:O': ['Fe2O3', 'iron(III) oxide', 'óxido de hierro(III)'],
  'Cu1:O': ['Cu2O', 'copper(I) oxide', 'óxido de cobre(I)'],
  'Pb4:O': ['PbO2', 'lead(IV) oxide', 'óxido de plomo(IV)'],
  'Sn4:S': ['SnS2', 'tin(IV) sulfide', 'sulfuro de estaño(IV)'],
  'Ag:S': ['Ag2S', 'silver sulfide', 'sulfuro de plata'],
  'Zn:Cl': ['ZnCl2', 'zinc chloride', 'cloruro de zinc'],
  'Fe2:PO4': ['Fe3(PO4)2', 'iron(II) phosphate', 'fosfato de hierro(II)'],
  'Fe3:SO4': ['Fe2(SO4)3', 'iron(III) sulfate', 'sulfato de hierro(III)'],
};
const CHARGES: Record<string, number> = {
  Li: 1, Na: 1, K: 1, Mg: 2, Ca: 2, Ba: 2, Al: 3, Ag: 1, Zn: 2, Fe2: 2, Fe3: 3, Cu1: 1, Cu2: 2, Pb2: 2, Pb4: 4, Sn2: 2, Sn4: 4,
  NH4: 1, F: -1, Cl: -1, Br: -1, I: -1, O: -2, S: -2, N: -3, P: -3, OH: -1, NO3: -1, NO2: -1, C2H3O2: -1, SO4: -2, SO3: -2, CO3: -2, PO4: -3,
};

describe('ions and formulas', () => {
  it('has the right charge on every ion', () => {
    expect(Object.fromEntries([...IONS.values()].map((i) => [i.id, i.charge]))).toEqual(CHARGES);
  });
  it('writes and names known compounds', () => {
    for (const [id, [f, en, es]] of Object.entries(FORMULAS)) {
      const c = get(id);
      expect([plain(formulaOf(c)), compoundName(c, 'en'), compoundName(c, 'es')], id).toEqual([f, en, es]);
    }
  });
  it('makes every compound neutral in the lowest ratio, with no more than 4 of an ion', () => {
    for (const c of ALL_COMPOUNDS) {
      const r = ratio(c);
      expect(r.cation * c.cation.charge + r.anion * c.anion.charge, c.id).toBe(0);
      for (const d of [2, 3, 4]) expect(r.cation % d === 0 && r.anion % d === 0, c.id).toBe(false);
      expect(Math.max(r.cation, r.anion), c.id).toBeLessThanOrEqual(4);
    }
    expect(balance(get('Al:O'))).toBe('2(+3) + 3(−2) = 0');
    expect(balance(get('Na:Cl'))).toBe('(+1) + (−1) = 0');
  });
  it('has at least 20 compounds in every stage and five different ones in a run', () => {
    for (const st of HARBOR_STAGES) {
      expect(stageCompounds(st).length, st.id).toBeGreaterThanOrEqual(20);
      for (let i = 0; i < 40; i++) expect(new Set(pickCompounds(st, seeded(i)).map((c) => c.id)).size).toBe(5);
    }
  });
  it('never floats a look-alike that is a right answer', () => {
    for (const i of IONS.values()) for (const l of lookalikes(i)) {
      expect(l.id).not.toBe(i.id);
      expect(l.charge).not.toBe(0);
      if (l.fake) expect([...IONS.values()].some((k) => k.charge === l.charge && JSON.stringify(k.parts) === JSON.stringify(l.parts)), l.id).toBe(false);
    }
  });
  it('offers four different labels, one of them right', () => {
    for (const c of HARBOR_STAGES.filter((s) => s.label).flatMap(stageCompounds)) {
      for (let k = 0; k < 5; k++) {
        const list = labels(c, seeded(k));
        expect(new Set(list.map((l) => l.html)).size, c.id).toBe(4);
        expect(list.filter((l) => !l.mistake).map((l) => l.html), c.id).toEqual([formulaOf(c)]);
        for (const l of list) if (l.mistake) for (const lang of ['en', 'es'] as const) expect(explainLabel(c, l, lang)).not.toMatch(/undefined|NaN|—/);
      }
    }
  });
});

describe('the launch check', () => {
  const said = (id: string, have: Cargo): string | undefined => checkCargo(get(id), have).mistake;
  it('accepts only the lowest ratio of the right ions', () => {
    expect(checkCargo(get('Al:O'), load('Al', 2, 'O', 3)).ok).toBe(true);
    expect(said('Mg:O', load('Mg', 2, 'O', 2))).toBe('notReduced');
    expect(said('Mg:Cl', load('Mg', 1, 'Cl', 1))).toBe('oneEach');
    expect(said('Mg:Cl', load('Mg', 2, 'Cl', 1))).toBe('swapped');
    expect(said('Al:O', load('Al', 2, 'O', 2))).toBe('unbalanced');
    expect(said('Fe3:Cl', load('Fe3', 3, 'Cl', 1))).toBe('numeralAsCount');
  });
  it('names the wrong ion', () => {
    expect(said('Fe3:Cl', load('Fe2', 1, 'Cl', 3))).toBe('numeral');
    expect(said('Na:NO3', load('Na', 1, 'NO2', 1))).toBe('similarName');
    expect(said('Na:Cl', load('K', 1, 'Cl', 1))).toBe('wrongIon');
    expect(said('Na:Cl', { cation: null, anion: null })).toBe('empty');
    const [wrong, flipped] = lookalikes(IONS.get('Mg')!);
    expect(said('Mg:Cl', { ...load('Mg', 1, 'Cl', 1), cation: { ion: wrong!, n: 1 } })).toBe('charge');
    expect(said('Mg:Cl', { cation: null, anion: { ion: flipped!, n: 1 } })).toBe('signReversed');
  });
  it('explains every possible load without a gap, in both languages', () => {
    const rng = seeded(3);
    for (const c of ALL_COMPOUNDS) {
      const pos = [c.cation, ...lookalikes(c.cation), ...lookalikes(c.anion), IONS.get('Zn')!].filter((i) => i.charge > 0);
      const neg = [c.anion, ...lookalikes(c.cation), ...lookalikes(c.anion), IONS.get('Br')!].filter((i) => i.charge < 0);
      for (const p of [null, ...pos]) for (const n of [null, ...neg]) for (const [a, b] of [[1, 1], [2, 2], [3, 1], [1, 2]] as const) {
        const have: Cargo = { cation: p && { ion: p, n: a }, anion: n && { ion: n, n: b } };
        const result = checkCargo(c, have);
        if (result.ok) continue;
        for (const lang of ['en', 'es'] as const) for (const text of explainCargo(c, have, result, lang, rng() < 0.5)) {
          expect(text).not.toMatch(/undefined|NaN|null|—|\bión\b|\busted\b/);
        }
      }
    }
  });
});

describe('the dock', () => {
  for (const [w, h] of [[480, 270], [300, 230], [300, 340]] as const) {
    it(`lets a careful player open every crate at ${w} x ${h}`, () => {
      let longest = 0;
      HARBOR_STAGES.forEach((st, k) => {
        for (const c of stageCompounds(st)) {
          const sim = new HarborSim(st, c, w, h, seeded(k * 100 + c.id.length));
          while (!checkCargo(c, sim.cargo).ok && sim.ticks < 60 * 90) {
            sim.step(harborInput(sim, c));
            sim.events.length = 0;
          }
          expect(checkCargo(c, sim.cargo).ok, c.id).toBe(true);
          longest = Math.max(longest, sim.ticks * DT);
        }
      });
      expect(longest).toBeLessThan(60);
    });
  }
  it('waits for the first press and keeps the ions still until then', () => {
    const sim = new HarborSim(HARBOR_STAGES[1]!, get('Mg:Cl'), 480, 270, seeded(1));
    const before = sim.tokens.map((t) => t.x);
    for (let i = 0; i < 100; i++) sim.step({ dir: 0, jumpHeld: false, jumpPressed: false });
    expect([sim.ticks, sim.tokens.map((t) => t.x)]).toEqual([0, before]);
  });
  it('floats the right ions no more often than their look-alikes', () => {
    const c = get('Mg:Cl');
    const sim = new HarborSim(HARBOR_STAGES[1]!, c, 480, 270, seeded(8));
    const seen = new Map<number, boolean>();
    for (let i = 0; i < 60 * 300; i++) {
      sim.step({ dir: i ? 0 : 1, jumpHeld: false, jumpPressed: false });
      for (const t of sim.tokens) seen.set(t.id, t.ion.id === 'Mg' || t.ion.id === 'Cl');
    }
    const right = [...seen.values()].filter(Boolean).length;
    expect(right / seen.size).toBeGreaterThan(0.3);
    expect(right / seen.size).toBeLessThan(0.5);
  });
});

describe('words and saving', () => {
  const flat = (v: unknown, path = ''): [string, string][] => typeof v === 'string' ? [[path, v]] : Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`));
  it('has the same lines and blanks in both languages, in Style Kit wording', () => {
    const [en, es] = [new Map(flat(HARBOR.en)), new Map(flat(HARBOR.es))];
    expect([...es.keys()]).toEqual([...en.keys()]);
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of en) expect(blanks(es.get(k)!), k).toEqual(blanks(v));
    for (const line of [...en.values(), ...es.values()]) expect(line).not.toMatch(/—|\bión\b|\busted\b/i);
    for (const lang of ['en', 'es'] as const) for (const key of ['busyPop', 'fullPop', 'lostPop'] as const) for (const ch of HARBOR[lang][key]) expect(FONT_CHARS, ch).toContain(ch);
  });
  it('keeps a save made before Ion Harbor existed, and saves opened crates', () => {
    const { found: _f, world: _w, seen: _s, ...old } = { ...emptySave(), xp: 320, forms: ['6-12-0'], lang: 'es' };
    const save = parseSave(JSON.stringify(old));
    expect([save.xp, save.forms, save.lang, save.world, save.found]).toEqual([320, ['6-12-0'], 'es', 'atom', {}]);
    expect(ALL_FORMS).toHaveLength(36);
    const box = new Map<string, string>();
    const storage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
    const p = new Progress(storage);
    expect([p.find('harbor', 'Na:Cl'), p.find('harbor', 'Na:Cl')]).toEqual([true, false]);
    expect(new Progress(storage).data.found.harbor).toEqual(['Na:Cl']);
    expect(parseSave('{"compounds":["Na:Cl","x",3],"world":"moon"}')).toMatchObject({ found: { harbor: ['Na:Cl'] }, world: 'atom' });
  });
});
