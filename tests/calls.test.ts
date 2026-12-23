// The number asked for before a build: right, among different answers, and with a hint that does not give it away.
import { describe, expect, it } from 'vitest';
import { atomCall, bridgeCall, electronCall, formulaCall, ionCall, type Call } from '../src/calls.ts';
import { STAGES, solve } from '../src/chem.ts';
import { RIDGE_STAGES, stageEquations } from '../src/equations.ts';
import { HARBOR_STAGES, ratio, stageCompounds } from '../src/ionic.ts';
import { FOREST_STAGES, stageTargets, valence } from '../src/molecules.ts';
import { MINE_STAGES, atomsOf } from '../src/moles.ts';

const plain = (html: string): string => html.replace(/<[^>]+>/g, '');

function sound(c: Call, right: string): void {
  expect(c.options.length, c.ask).toBeGreaterThanOrEqual(3);
  expect(c.options.length).toBeLessThanOrEqual(4);
  expect(new Set(c.options).size).toBe(c.options.length);
  expect(plain(c.options[c.right]!), c.show).toBe(right);
  expect(plain(c.ask + c.show + c.options.join())).not.toMatch(/undefined|\bNaN\b|—/);
  c.options.forEach((_, i) => i !== c.right && expect(c.why(i).join(' ').length).toBeGreaterThan(20));
}

describe('calls before a build', () => {
  for (const lang of ['en', 'es'] as const) {
    it(`asks for the right particle of every atom (${lang})`, () => {
      for (const st of STAGES) for (const t of st.pools.flat()) for (const roll of [0, 0.9]) {
        const c = atomCall(st.id, t, lang, () => roll);
        sound(c, String(solve(t)[/electron/.test(c.ask) ? 'e' : 'n']));
      }
    });
    it(`asks for the lowest ratio of every compound (${lang})`, () => {
      for (const st of HARBOR_STAGES.slice(1)) for (const x of stageCompounds(st)) {
        const { cation, anion } = ratio(x);
        sound(ionCall(x, lang), `${cation} ${x.cation.name[lang]} + ${anion} ${x.anion.name[lang]}`);
      }
    });
    it(`asks for a coefficient of every equation (${lang})`, () => {
      for (const st of RIDGE_STAGES.slice(2)) for (const eq of stageEquations(st)) for (const roll of [0, 0.5, 0.99]) {
        const c = bridgeCall(eq, lang, () => roll);
        const at = eq.formulas.findIndex((f) => plain(c.ask).includes(` ${f} `));
        sound(c, String(eq.answer[at]));
      }
    });
    it(`counts atoms and valence electrons (${lang})`, () => {
      for (const t of MINE_STAGES[0]!.pools.flat()) if (t.kind === 'mass') sound(formulaCall(t.formula, lang), String(Math.max(...atomsOf(t.formula))));
      for (const t of stageTargets(FOREST_STAGES[0]!)) if (t.kind === 'lewis') sound(electronCall(t.mol, lang), String(valence(t.mol)));
    });
  }
});
