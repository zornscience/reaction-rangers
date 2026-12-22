import { describe, expect, it } from 'vitest';
import { BAY_MINE, BAY_SORT, askHtml, bayUnit, because, cardHtml, cardTag, explainCard, explainSlip, gateLabel } from '../src/bayStrings.ts';
import { checkChain, valueChoices, valueOf } from '../src/convert.ts';
import { FONT_CHARS } from '../src/font.ts';
import { chainJob } from '../src/miner.ts';
import { MinerSim } from '../src/minerSim.ts';
import { REGISTRY, WORLDS } from '../src/registry.ts';
import {
  ALL_BAY_CARDS, ALL_BAY_FINDS, ALL_SOLUTION_TASKS, CURVES, EVERYDAY, MINE_BAY_STAGES, SOLUTES, SORT_BAY_STAGES, diagnosePh, isAcid, isStrong, numberCard, pickBayTrays, pickSolutions, solubility, solutionTask,
  type CurveCard, type NumberCard,
} from '../src/solutions.ts';
import { TRAY_MAX, checkTray } from '../src/sorter.ts';
import { SorterSim } from '../src/sorterSim.ts';
import { minerExtra, minerInput, sorterInput } from './bot.ts';

const seeded = (seed: number) => (): number => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const plain = (s: string): string => s.replace(/<[^>]+>/g, '');
const LANGS = ['en', 'es'] as const;
const answer = (id: string): number => {
  const { conversion: c } = solutionTask(id);
  return valueOf(c.start, c.path.map((i) => c.factors[i]!));
};
const curves = ALL_BAY_CARDS.filter((c): c is CurveCard => c.kind === 'curve');
const numbers = ALL_BAY_CARDS.filter((c): c is NumberCard => c.kind === 'ph');

describe('molarity and dilution', () => {
  // Worked out by hand. The first of each dilution pair is from lesson 7.4 or close to it.
  it.each([
    ['conc:2:4:NaCl', 0.5], ['conc:1:4:C6H12O6', 0.25], ['moles:2:3:NaCl', 6], ['moles:0.5:4:KCl', 2], ['liters:6:2:NaCl', 3], ['liters:3:6:HCl', 0.5],
    ['milli:1:500:NaCl', 2], ['milli:0.1:200:C6H12O6', 0.5], ['grams:1:2:NaOH', 0.5], ['grams:2:5:CaCl2', 0.4],
    ['to:50:6:300:HCl', 1], ['to:10:0.1:100:NaOH', 0.01], ['water:20:5:80:KCl', 1], ['stock:500:1.5:12:HCl', 62.5], ['total:10:0.8:0.2:CuSO4', 40],
  ])('%s is %d', (id, want) => expect(answer(id)).toBe(want));

  it('has one right setup, answers a student can find without a calculator, and no two tunnels alike', () => {
    for (const t of ALL_SOLUTION_TASKS) {
      const c = t.conversion;
      const right = c.path.map((i) => c.factors[i]!);
      expect(checkChain(c, right).ok, t.id).toBe(true);
      if (right.length === 1) c.factors.forEach((f, i) => expect(checkChain(c, [f]).ok, `${t.id} factor ${i}`).toBe(i === 0));
      // No wrong factor may give the right number by luck. With milliliters the number can match, but its unit is wrong.
      if (right.length === 1) for (const f of c.factors.slice(1)) if (f.slip !== 'milli') expect(valueOf(c.start, [f]), t.id).not.toBe(valueOf(c.start, right));
      expect(new Set(c.factors.map((f) => JSON.stringify([f.top, f.bottom]))).size, t.id).toBe(4);
      const value = valueOf(c.start, right);
      expect(String(value).replace(/^0\.0*|\.|0+$/g, '').length, `${t.id}: ${value}`).toBeLessThanOrEqual(2);
      const choices = valueChoices(c, seeded(3));
      expect(choices).toHaveLength(4);
      expect(choices.filter((o) => !o.mistake)).toHaveLength(1);
    }
    for (const s of MINE_BAY_STAGES) expect(s.pools.flat().length, s.id).toBeGreaterThanOrEqual(20);
  });
  it('makes every dilution weaker, with the moles unchanged', () => {
    for (const t of ALL_SOLUTION_TASKS) {
      const [a, b, c] = t.n as [number, number, number];
      const v = answer(t.id);
      const pair = { to: [a * b, v * c], water: [a * b, v * (a + c)], stock: [a * b, v * c], total: [a * b, v * c] }[t.kind as string];
      if (pair) expect(pair[0], t.id).toBeCloseTo(pair[1]!, 8);
      if (t.kind === 'to' || t.kind === 'water') expect(v).toBeLessThan(b);
    }
  });
  it('explains every wrong cart in both languages', () => {
    for (const t of ALL_SOLUTION_TASKS) for (const lang of LANGS) {
      const c = t.conversion;
      const job = chainJob(c, c.path.length, lang, bayUnit, seeded(1), (f) => explainSlip(t, f, lang));
      const carts = [[], ...c.factors.map((_, i) => [i]), ...(c.path.length > 1 ? c.factors.flatMap((_, i) => c.factors.map((_x, k) => [i, k])) : [])];
      for (const picks of carts) for (const again of [false, true]) {
        const why = job.check(picks, again);
        if (!why) continue;
        for (const line of [...why, askHtml(t, lang), ...job.choices.map((o) => o.why)]) expect(line, `${t.id} ${picks}`).not.toMatch(/undefined|NaN|—|mol\/L/);
        expect(why.every(Boolean), `${t.id} ${picks}`).toBe(true);
      }
    }
  });
  it('lets a scripted player finish every cart at each arena size', () => {
    for (const [w, h] of [[480, 270], [300, 230], [300, 340]] as const) for (const stage of MINE_BAY_STAGES) for (const seed of [1, 2, 3]) {
      const rng = seeded(seed);
      const jobs = pickSolutions(stage, rng).map((t) => ({ goal: t.conversion.path, dig: { tunnels: 4, limit: t.conversion.path.length, swap: true } }));
      const sim = new MinerSim(stage.rock, jobs[0]!.dig, w, h, rng);
      for (const { goal, dig } of jobs) {
        sim.setJob(dig);
        const done = (): boolean => minerExtra(sim.picks, goal) < 0 && sim.picks.length === goal.length;
        let steps = 0;
        while (!done() && steps++ < 60 * 60) sim.step(minerInput(sim, goal));
        expect(done(), `${stage.id} at ${w}x${h}`).toBe(true);
      }
    }
  });
});

describe('solubility', () => {
  it('has the values that lesson 7.2 gives', () => {
    for (const [s, t, g] of [['KNO3', 0, 13], ['KNO3', 20, 32], ['KNO3', 30, 46], ['KNO3', 50, 85], ['KNO3', 60, 106], ['KNO3', 70, 138], ['NaNO3', 10, 80], ['NH4Cl', 50, 50], ['NH4Cl', 70, 60], ['NaCl', 0, 35.7], ['NaCl', 20, 36], ['NaCl', 100, 39.8], ['NH3', 0, 88], ['NH3', 100, 7]] as const) expect(solubility(s, t), `${s} ${t}`).toBe(g);
  });
  it('sorts the three points of the lesson graph, and never sets a card too close to a curve to read', () => {
    const gate = (id: string) => curves.find((c) => c.id === id)!.gate;
    expect([gate('KNO3@50:120'), gate('KNO3@50:85'), gate('KNO3@60:70')]).toEqual(['supersaturated', 'saturated', 'unsaturated']);
    for (const c of curves) {
      expect(c.g, c.id).toBeLessThan(150);
      if (c.gate !== 'saturated') expect(Math.abs(c.g - solubility(c.solute, c.t)), c.id).toBeGreaterThanOrEqual(10);
      else expect(CURVES[c.solute]!.some(([t]) => t === c.t), c.id).toBe(true);
    }
    // The buttons show the grams, so they have to differ.
    for (const s of Object.keys(CURVES)) {
      const g = curves.filter((c) => c.solute === s).map((c) => c.g);
      expect(new Set(g).size, s).toBe(g.length);
      expect(new Set(curves.filter((c) => c.solute === s).map((c) => c.gate)).size, s).toBe(3);
    }
  });
});

describe('acids, bases and pH', () => {
  it('knows pH, by hand', () => {
    for (const [f, e, ph] of [['HCl', 3, 3], ['HNO3', 1, 1], ['NaOH', 2, 12], ['KOH', 5, 9], ['LiOH', 1, 13]] as const) expect(numberCard(f, e).gate, f).toBe(String(ph));
    expect(['HCl', 'H2SO4', 'HF', 'NH3', 'Ca(OH)2', 'CH3COOH'].map((f) => [isAcid(f), isStrong(f)])).toEqual([[true, true], [true, true], [true, false], [false, false], [false, true], [true, false]]);
    expect([...EVERYDAY.values()].filter((x) => x.ph === 7).map((x) => x.en)).toEqual(['pure water', 'NaCl in water', 'sugar water']);
  });
  it('puts a higher pH at "less acidic", also when both are acidic', () => {
    const at = (id: string) => ALL_BAY_CARDS.find((c) => c.id === id)!.gate;
    expect([at('pH 2 to 4'), at('pH 5 to 4'), at('10^-1 to 5'), at('10^-6 to 5'), at('pH 8 to 9')]).toEqual(['more', 'less', 'more', 'less', 'more']);
  });
  it('names the mistake', () => {
    expect([diagnosePh(numberCard('NaOH', 2), '2'), diagnosePh(numberCard('HCl', 3), '11'), diagnosePh(numberCard('HCl', 3), '2'), diagnosePh(numberCard('HCl', 3, true), '2'), diagnosePh(numberCard('HCl', 3), '10'), diagnosePh(numberCard('KOH', 3), '12')])
      .toEqual(['pOH', 'subtracted', 'zeros', 'other', 'side', 'zeros']);
  });
});

describe('trays', () => {
  it('needs two gates or more, repeats nothing, and always has the right gate', () => {
    for (const stage of SORT_BAY_STAGES) for (let seed = 1; seed <= 300; seed++) {
      const trays = pickBayTrays(stage, seeded(seed));
      expect(trays).toHaveLength(5);
      const ids = trays.flatMap((t) => t.cards.map((c) => c.id));
      expect(new Set(ids).size).toBe(ids.length);
      for (const t of trays) {
        const at = `${stage.id} ${t.ask} seed ${seed}`;
        expect(t.cards.length, at).toBeGreaterThanOrEqual(3);
        expect(t.cards.length, at).toBeLessThanOrEqual(TRAY_MAX);
        expect(new Set(t.gates).size, at).toBe(t.ask === 'ph' ? 4 : t.gates.length);
        for (const c of t.cards) expect(t.gates, at).toContain(c.gate);
        expect(new Set(t.cards.map((c) => c.gate)).size, at).toBeGreaterThanOrEqual(2);
        for (const id of t.finds) expect(ALL_BAY_FINDS.some((f) => f.id === id), id).toBe(true);
      }
    }
    for (const s of SORT_BAY_STAGES) expect(new Set(s.pools.flat().flatMap((p) => p.cards.map((c) => c.id))).size).toBeGreaterThanOrEqual(20);
  });
  it('lets a scripted player finish every tray at each arena size', () => {
    for (const [w, h] of [[480, 270], [300, 230], [300, 340]] as const) for (const stage of SORT_BAY_STAGES) for (const seed of [1, 2, 3]) {
      const sim = new SorterSim(stage.spark, w, h, seeded(seed));
      for (const tray of pickBayTrays(stage, seeded(seed + 50))) {
        sim.setTray(tray.cards.length, tray.gates.length);
        const sent = (): (string | null)[] => sim.placed.map((g) => (g === null ? null : tray.gates[g]!));
        let steps = 0;
        while (!checkTray(tray, sent()).ok && steps++ < 60 * 60) sim.step(sorterInput(sim, tray));
        expect(checkTray(tray, sent()).ok, `${stage.id} at ${w}x${h}`).toBe(true);
      }
    }
  });
});

describe('words', () => {
  const flat = (v: unknown, path = ''): [string, string][] => (typeof v === 'string' ? [[path, v]] : Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`)));
  const banned = /—|\bión\b|\busted\b|insaturada|undefined|\[object|\bNaN\b/i;
  it('has the same lines and blanks in both languages, in Style Kit wording', () => {
    for (const words of [BAY_MINE, BAY_SORT]) {
      const [en, es] = [new Map(flat(words.en)), new Map(flat(words.es))];
      expect([...es.keys()].sort()).toEqual([...en.keys()].sort());
      const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
      for (const [k, v] of es) expect(blanks(v), k).toEqual(blanks(en.get(k)!));
      for (const line of [...en.values(), ...es.values()]) expect(line).not.toMatch(banned);
      for (const lang of LANGS) {
        expect(words[lang].scene).toHaveLength(4);
        for (const [k, v] of flat(words[lang])) if (k.endsWith('Pop')) for (const ch of v) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
        for (const s of REGISTRY.solutions.stages) expect(words[lang].stageInfo[s.id].name).toBeTruthy();
      }
    }
    for (const { en, es } of [...SOLUTES.values(), ...EVERYDAY.values()]) expect(en && es).toBeTruthy();
  });
  it('explains every wrong gate, and holds the answer back the first time', () => {
    for (const stage of SORT_BAY_STAGES) for (let seed = 1; seed <= 60; seed++) for (const tray of pickBayTrays(stage, seeded(seed))) for (const card of tray.cards) for (const gate of tray.gates) for (const lang of LANGS) {
      if (gate === card.gate) continue;
      const [first, second] = [explainCard(card, gate, lang, false), explainCard(card, gate, lang, true)];
      const at = `${card.id} at ${gate}`;
      for (const line of [...first, ...second, because(card, lang), cardHtml(card, lang), cardTag(card), gateLabel(card.gate, lang)]) expect(line, at).not.toMatch(banned);
      expect([...first, ...second].every(Boolean), at).toBe(true);
      const said = plain(first.join(' '));
      expect(said, at).not.toMatch(/So it goes|Así que va/);
      if (card.kind === 'ph') {
        expect(said, at).not.toContain(`pH = ${card.gate}`);
        expect(plain(second.join(' ')), at).toMatch(new RegExp(`(pH|14 − \\d) = ${card.gate}\\.`));
      }
      if (card.kind === 'curve') expect(said, at).not.toContain(`${solubility(card.solute, card.t)} g `.repeat(card.gate === 'saturated' ? 2 : 1));
    }
  });
  it('uses stage ids that no other world has', () => {
    const ids = WORLDS.flatMap((w) => REGISTRY[w].stages.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(numbers.length).toBeGreaterThan(20);
  });
});
