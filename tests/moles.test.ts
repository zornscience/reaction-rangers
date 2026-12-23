import { afterEach, describe, expect, it, vi } from 'vitest';
import { canFinish, checkChain, factor, numberHtml, numberText, struck, valueChoices, valueOf, type Conversion } from '../src/convert.ts';
import { FONT_CHARS } from '../src/font.ts';
import { countVerdict } from '../src/judge.ts';
import { chainJob } from '../src/miner.ts';
import { MinerSim, type Dig } from '../src/minerSim.ts';
import { MINES, explainAtoms, explainMass, explainRatio, mineUnit } from '../src/minesStrings.ts';
import {
  ALL_TASKS, ATOMIC_MASS, MINE_STAGES, ORES, RECIPES, atomsOf, checkAtoms, classMass, elementsOf, massChoices, molarMass, pickTasks, type MineTask,
} from '../src/moles.ts';
import { REGISTRY } from '../src/registry.ts';
import { seeded } from '../src/sim.ts';
import { minerExtra, minerInput } from './bot.ts';

const plain = (html: string): string => html.replace(/<[^>]+>/g, '');
const conversions = ALL_TASKS.flatMap((t) => (t.kind === 'mass' ? [] : [t]));
/** Every setup of up to `n` factors, in order. */
function* setups(count: number, n: number): Generator<number[]> {
  yield [];
  if (n > 0) for (const rest of setups(count, n - 1)) if (rest.length === n - 1) for (let i = 0; i < count; i++) yield [...rest, i];
  if (n > 1) for (const s of setups(count, n - 1)) if (s.length > 0 && s.length < n) yield s;
}

describe('the conversion engine', () => {
  const water: Conversion = {
    start: { n: 36, unit: 'g' }, want: 'molecules',
    factors: [factor(1, 'mol', 18, 'g'), factor(18, 'g', 1, 'mol'), factor(6.02e23, 'molecules', 1, 'mol'), factor(1, 'mol', 6.02e23, 'molecules')],
    path: [0, 2],
  };
  const pick = (...is: number[]) => is.map((i) => water.factors[i]!);
  it('names the mistake in a setup', () => {
    expect(checkChain(water, pick(0, 2)).ok).toBe(true);
    expect(checkChain(water, pick(2, 0)).ok).toBe(true); // multiplying works in any order
    expect(checkChain(water, [])).toMatchObject({ mistake: 'empty' });
    expect(checkChain(water, pick(1))).toMatchObject({ mistake: 'flipped', at: 0 });
    expect(checkChain(water, pick(2))).toMatchObject({ mistake: 'noCancel', at: 0 });
    expect(checkChain(water, pick(0))).toMatchObject({ mistake: 'unfinished', left: { top: ['mol'], bottom: [] } });
    expect(checkChain(water, pick(0, 3))).toMatchObject({ mistake: 'flipped', at: 1 });
  });
  it('strikes the units that cancel, and only those', () => {
    expect(struck(water.start, pick(0, 2))).toEqual([true, true, true, false, true]);
    expect(struck(water.start, pick(1))).toEqual([false, false, false]);
  });
  it('works for molarity, which Solution Bay needs', () => {
    // 2 mol in 4 L is 0.5 mol/L.
    const c: Conversion = { start: { n: 2, unit: 'mol' }, want: 'mol/L', factors: [factor(1, '', 4, 'L'), factor(4, 'L', 1, '')], path: [0] };
    expect(checkChain(c, [c.factors[0]!]).ok).toBe(true);
    expect(checkChain(c, [c.factors[1]!]).ok).toBe(false);
    expect(valueOf(c.start, [c.factors[0]!])).toBe(0.5);
    // 3 L of a 2 mol/L solution holds 6 mol.
    const d: Conversion = { start: { n: 3, unit: 'L' }, want: 'mol', factors: [factor(2, 'mol', 1, 'L'), factor(1, 'L', 2, 'mol')], path: [0] };
    expect([checkChain(d, [d.factors[0]!]).ok, checkChain(d, [d.factors[1]!]).mistake]).toEqual([true, 'flipped']);
    expect(valueOf(d.start, [d.factors[0]!])).toBe(6);
    const job = chainJob(d, 1, 'en', (u) => u, seeded(1), () => '');
    expect([job.state([0]), plain(job.answer)]).toEqual(['right', '3 L × 2 mol / 1 L = 6 mol']);
  });
  it('writes numbers', () => {
    expect([18, 0.5, 100, 1000, 6.02e23, 6.02e24, 1.204e24].map(numberText)).toEqual(['18', '0.5', '100', '1000', '6.02 × 10^23', '6.02 × 10^24', '1.204 × 10^24']);
    expect(numberHtml(6.02e23)).toBe('6.02 × 10<sup>23</sup>');
  });
});

describe('the mole questions', () => {
  it('uses the masses of lesson 6.1, rounded', () => {
    expect([molarMass('H2O'), molarMass('CO2'), molarMass('Ca(NO3)2'), molarMass('CaCO3')]).toEqual([18, 44, 164, 100]);
    expect([classMass('H2O'), classMass('Ca(NO3)2')]).toEqual([18.02, 164.1]);
    for (const f of ORES) for (const e of elementsOf(f)) expect(ATOMIC_MASS[e], e).toBeGreaterThan(0);
    // The rounded value a student sees never strays far from the one used in class.
    for (const f of ORES) expect(Math.abs(molarMass(f) - classMass(f)) / classMass(f), f).toBeLessThan(0.01);
  });
  it('has exactly one right set of factors for every conversion', () => {
    for (const t of conversions) {
      const c = t.conversion;
      const stage = MINE_STAGES.find((s) => s.pools.flat().includes(t))!;
      const right = [...setups(c.factors.length, stage.steps)].filter((s) => checkChain(c, s.map((i) => c.factors[i]!)).ok);
      expect([...new Set(right.map((s) => [...s].sort().join()))], t.id).toEqual([[...c.path].sort().join()]);
      // Every factor without a slip is worth 1, and no factor with one is.
      if (t.kind === 'ratio') {
        const k = (f: string) => t.eq.answer[t.eq.formulas.indexOf(f)]!;
        for (const f of c.factors) {
          const true1 = f.top.unit.startsWith('mol') && f.top.n * k(f.bottom.unit.split(' ')[1]!) === f.bottom.n * k(f.top.unit.split(' ')[1]!);
          expect(true1, `${t.id} ${f.top.n} ${f.top.unit}`).toBe(!f.slip);
        }
        // Moles come out whole, so there is nothing to round.
        expect(Number.isInteger(valueOf(c.start, c.path.map((i) => c.factors[i]!))), t.id).toBe(true);
      } else expect(valueOf(c.start, c.path.map((i) => c.factors[i]!)), t.id).toBeGreaterThan(0);
    }
  });
  it('has enough tasks, no repeats in a run, and never the same tunnel order as a clue', () => {
    for (const s of MINE_STAGES) {
      expect(new Set(s.pools.flat().map((t) => t.id)).size, s.id).toBeGreaterThanOrEqual(20);
      const places = new Set<number>();
      for (let k = 0; k < 60; k++) {
        const run = pickTasks(s, seeded(k * 17 + 3));
        expect(new Set(run.map((t) => t.id)).size).toBe(5);
        for (const t of run) if (t.kind !== 'mass') places.add(t.conversion.path[0]!);
      }
      if (s.id !== 'molarMass') expect(places.size).toBe(4);
    }
    expect(REGISTRY.mines.finds.length).toBe(ORES.length + RECIPES.length);
  });
  it('offers four different values with one right', () => {
    for (const t of ALL_TASKS) for (let k = 0; k < 6; k++) {
      const texts = t.kind === 'mass' ? massChoices(t.formula, seeded(k)).map((o) => [numberText(o.n), !o.mistake] as const) : valueChoices(t.conversion, seeded(k)).map((o) => [numberText(o.n), !o.mistake] as const);
      expect(texts.length, t.id).toBe(4);
      expect(new Set(texts.map(([x]) => x)).size, t.id).toBe(4);
      expect(texts.filter(([, ok]) => ok).length, t.id).toBe(1);
    }
  });
  it('names the mistake in a cart of atoms', () => {
    expect(atomsOf('Ca(NO3)2')).toEqual([1, 2, 6]);
    expect(checkAtoms('Ca(NO3)2', [1, 2, 6]).ok).toBe(true);
    expect(checkAtoms('Ca(NO3)2', [1, 1, 3]).mistake).toBe('parentheses');
    expect(checkAtoms('Ca(NO3)2', [1, 1, 6]).mistake).toBe('parentheses');
    expect(checkAtoms('CO2', [1, 1]).mistake).toBe('subscripts');
    expect(checkAtoms('CO2', [1, 3])).toMatchObject({ mistake: 'over', off: [1] });
    expect(checkAtoms('CO2', [0, 2])).toMatchObject({ mistake: 'short', off: [0] });
    expect(checkAtoms('CO2', [0, 0]).mistake).toBe('empty');
  });
});

describe('the explanations', () => {
  const clean = (text: string, id: string): void => {
    if (/undefined|\bNaN\b|null|—|\bión\b|\{\w+\}/.test(text) || !text) throw new Error(`${id}: ${text}`);
  };
  it('cover every wrong setup and value, and hold the setup back the first time', () => {
    for (const t of conversions) for (const lang of ['en', 'es'] as const) {
      const job = chainJob(t.conversion, 2, lang, mineUnit(lang), seeded(4), (f) => (t.kind === 'ratio' ? explainRatio(t, f, lang) : ''));
      for (const s of setups(4, 2)) {
        if (job.state(s) === 'right') continue;
        const [early, late] = [job.explain(s, false, 0), job.explain(s, true, 0)];
        early.concat(late).forEach((x) => clean(x, t.id));
        expect([early.length, late.length]).toEqual([1, 2]);
      }
      for (const o of job.choices) if (!o.ok) clean(o.why, t.id);
      expect(job.state(t.conversion.path)).toBe('right');
    }
  });
  it('cover every wrong cart and sum', () => {
    for (const t of ALL_TASKS) if (t.kind === 'mass') for (const lang of ['en', 'es'] as const) {
      const need = atomsOf(t.formula);
      const wrong = [need.map(() => 0), need.map(() => 1), ...need.flatMap((_, i) => [1, -1].map((d) => need.map((n, k) => (k === i ? n + d : n))))];
      for (const have of wrong) {
        const result = checkAtoms(t.formula, have);
        if (!result.ok) for (const again of [false, true]) explainAtoms(t.formula, have, result, lang, again).forEach((x) => clean(x, t.id));
      }
      for (const o of massChoices(t.formula, seeded(2))) if (o.mistake) clean(explainMass(o, molarMass(t.formula), lang), t.id);
    }
  });
});

describe('the mine', () => {
  const digFor = (t: MineTask): { dig: Dig; goal: number[] } => t.kind === 'mass'
    ? { dig: { tunnels: elementsOf(t.formula).length }, goal: atomsOf(t.formula).flatMap((n, i) => Array<number>(n).fill(i)) }
    : { dig: { tunnels: 4 }, goal: [...t.conversion.path] };
  for (const [w, h] of [[480, 270], [300, 230], [300, 340]] as const) {
    it(`lets a careful player load every cart at ${w} x ${h}`, () => {
      MINE_STAGES.forEach((st, k) => {
        for (const t of st.pools.flat()) {
          const { dig, goal } = digFor(t);
          const sim = new MinerSim(st.rock, dig, w, h, seeded(k * 100 + t.id.length));
          sim.tunnels.forEach((p, i) => {
            expect(p.x - p.w / 2).toBeGreaterThanOrEqual(2);
            expect(p.x + p.w / 2).toBeLessThanOrEqual(w - 2);
            const next = sim.tunnels[i + 1];
            if (next) expect(next.x - next.w / 2 - p.x - p.w / 2).toBeGreaterThanOrEqual(3);
          });
          const done = (): boolean => sim.picks.length === goal.length && minerExtra(sim.picks, goal) < 0;
          while (!done() && sim.ticks < 60 * 60) sim.step(minerInput(sim, goal));
          expect(done(), t.id).toBe(true);
        }
      });
    });
  }
  const still = { dir: 0, jumpHeld: false, jumpPressed: false } as const;
  const press = { ...still, jumpPressed: true };
  const dig = (sim: MinerSim): void => { sim.step(press); for (let i = 0; i < 20; i++) sim.step(still); };
  it('waits for the first press', () => {
    const sim = new MinerSim(6, { tunnels: 4 }, 480, 270, seeded(1));
    for (let i = 0; i < 100; i++) sim.step(still);
    expect(sim.ticks).toBe(0);
    sim.step({ ...still, dir: 1 });
    expect(sim.ticks).toBe(1);
  });
  it('drops the last pick on request, and judges a counted cart as it fills', () => {
    const chain = new MinerSim(0, { tunnels: 4 }, 480, 270, seeded(1));
    chain.picks = [0, 1];
    chain.drop();
    expect(chain.picks).toEqual([0]);
    const count = new MinerSim(0, { tunnels: 2, verdict: (picks) => countVerdict([0, 1].map((i) => picks.filter((p) => p === i).length), [1, 2]) }, 480, 270, seeded(1));
    count.x = count.tunnels[1]!.x - 10;
    for (let i = 0; i < 3; i++) dig(count);
    expect([count.picks, count.judge.overload?.part]).toEqual([[1, 1, 1], 1]);
    while (count.judge.halt === null) count.step(still);
    expect(count.events.at(-1)).toEqual({ kind: 'late', part: 1 });
    count.clear(1);
    expect(count.picks).toEqual([]);
  });
  it('tells a factor that can still work from one that cannot', () => {
    for (const t of conversions) for (const steps of [t.conversion.path.length, 2]) {
      expect(canFinish(t.conversion, [], steps), t.id).toBe(true);
      expect(canFinish(t.conversion, t.conversion.path.slice(0, 1), steps), t.id).toBe(true);
      expect(t.conversion.factors.some((_, i) => !canFinish(t.conversion, [i], steps)), t.id).toBe(true);
    }
  });
  it('loses the last pick to a rock, and only when it hits', () => {
    const sim = new MinerSim(0, { tunnels: 4 }, 480, 270, seeded(1));
    sim.started = true;
    sim.picks = [2, 1];
    sim.rocks = [{ x: sim.x + 10, y: 150 }, { x: sim.x + 60, y: 150 }];
    for (let i = 0; i < 60; i++) sim.step(still);
    expect(sim.picks).toEqual([2]);
  });
});

describe('the words', () => {
  const flat = (v: unknown, path = ''): [string, string][] => typeof v === 'string' ? [[path, v]] : Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`));
  it('has the same lines and blanks in both languages, in Style Kit wording', () => {
    const [en, es] = [new Map(flat(MINES.en)), new Map(flat(MINES.es))];
    expect([...es.keys()]).toEqual([...en.keys()]);
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of en) expect(blanks(es.get(k)!), k).toEqual(blanks(v));
    for (const line of [...en.values(), ...es.values()]) expect(line).not.toMatch(/—|\bión\b|\busted\b|peso molecular|razón molar/i);
    for (const lang of ['en', 'es'] as const) for (const key of ['lostPop', 'missPop'] as const) for (const ch of MINES[lang][key]) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
  });
});

describe('with two decimal places', () => {
  afterEach(() => { vi.doUnmock('../src/config.ts'); vi.resetModules(); });
  it('still has one right value for every task', async () => {
    vi.resetModules();
    vi.doMock('../src/config.ts', async (real) => ({ ...(await real<object>()), WHOLE_MASSES: false }));
    const m = await import('../src/moles.ts');
    const words = await import('../src/minesStrings.ts');
    expect(m.molarMass('H2O')).toBe(18.02);
    expect(words.MINES.en.sign).toBe('{n} g/mol');
    for (const t of m.ALL_TASKS) {
      const choices = t.kind === 'mass' ? m.massChoices(t.formula, seeded(1)) : valueChoices(t.conversion, seeded(1));
      expect(new Set(choices.map((o) => numberText(o.n))).size, t.id).toBe(4);
    }
  });
});
