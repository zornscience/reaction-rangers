import { describe, expect, it } from 'vitest';
import { ALL_ENERGY, ENERGY_STAGES, gasMoles, pickEnergy, shiftOf, term, type EnergyCard, type Reaction } from '../src/energy.ts';
import { contents } from '../src/equations.ts';
import { TRAY_MAX, checkTray } from '../src/sorter.ts';
import { SorterSim } from '../src/sorterSim.ts';
import { TEXT, VOLCANO, WHY, because, cardHtml, explainCard, gateLabel } from '../src/volcanoStrings.ts';
import { sorterInput } from './bot.ts';

const seeded = (seed: number) => (): number => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const plain = (s: string): string => s.replace(/<[^>]+>/g, '');
const ofKind = <K extends EnergyCard['kind']>(kind: K) => ALL_ENERGY.filter((c): c is Extract<EnergyCard, { kind: K }> => c.kind === kind);
const gateOf = (id: string): string | undefined => ALL_ENERGY.find((c) => c.id === id)?.gate;

describe('the chemistry', () => {
  it('uses balanced equations, in atoms and in charge', () => {
    const all = new Map<string, Reaction>([...ofKind('heat'), ...ofKind('shift')].map((c) => [`${c.kind}:${c.eq.id}`, c.eq]));
    expect(all.size).toBe(20);
    for (const [id, eq] of all) {
      const total = new Map<string, number>();
      let charge = 0;
      for (const [side, sign] of [[eq.left, 1], [eq.right, -1]] as const) for (const t of side) {
        charge += sign * t.coef * t.charge;
        contents(t.formula).forEach((n, el) => total.set(el, (total.get(el) ?? 0) + sign * n * t.coef));
      }
      expect([...total.values()].every((n) => n === 0), id).toBe(true);
      expect(charge, id).toBe(0);
    }
  });
  it('knows which way heat goes', () => {
    // Worked out by hand, not copied from the game's output.
    for (const id of ['methane', 'water', 'carbon', 'rust', 'ammonia']) expect([gateOf(`heat:${id}`), gateOf(`back:${id}`)], id).toEqual(['exo', 'endo']);
    for (const id of ['nitric', 'lime', 'mercury', 'watergas', 'dioxide']) expect([gateOf(`heat:${id}`), gateOf(`back:${id}`)], id).toEqual(['endo', 'exo']);
    expect([gateOf('dH:-890'), gateOf('dH:181'), gateOf('bonds:679-862'), gateOf('bonds:862-679')]).toEqual(['exo', 'endo', 'exo', 'endo']);
  });
  it('draws hills that go up before they come down', () => {
    for (const { hill, id, gate, arrow } of ofKind('hill')) {
      expect(hill.peak, id).toBeGreaterThan(Math.max(hill.reactants, hill.products));
      expect(Math.abs(hill.reactants - hill.products), id).toBeGreaterThanOrEqual(30);
      if (!arrow) expect(gate, id).toBe(hill.products < hill.reactants ? 'exo' : 'endo');
    }
  });
  it('needs both energy and orientation for a reaction', () => {
    expect(['hit:70/60', 'hit:40/60', 'hit:90/50x'].map(gateOf)).toEqual(['reacts', 'bounces', 'bounces']);
  });
  it('shifts the way a hand-made list says', () => {
    const right = 'nh3/+N2 nh3/+H2 nh3/-NH3 so3/+O2 fescn/+Fe^3+ fescn/-FeSCN^2+ nh3/cool so3/cool no2/warm pcl5/warm caco3/warm no/warm nh3/squeeze so3/squeeze methanol/squeeze no2/expand pcl5/expand hi/+H2 methanol/+CO pcl5/-Cl2 methanol/cool no2/-NO2 shift/-H2';
    const left = 'nh3/+NH3 nh3/-H2 so3/+SO3 so3/-SO2 fescn/+FeSCN^2+ fescn/-SCN^- nh3/warm so3/warm shift/warm methanol/warm no2/cool caco3/cool no/cool nh3/expand so3/expand no2/squeeze pcl5/squeeze caco3/squeeze hi/-H2 methanol/-CO pcl5/+PCl3 pcl5/cool shift/+CO2 no2/+NO2';
    const none = 'hi/squeeze hi/expand shift/squeeze no/squeeze no/expand nh3/catalyst so3/catalyst shift/catalyst no2/argon hi/argon nh3/argon';
    const want = Object.fromEntries(Object.entries({ right, left, none }).flatMap(([gate, ids]) => ids.split(' ').map((id) => [`eq:${id}`, gate])));
    expect(Object.fromEntries(ofKind('shift').map((c) => [c.id, c.gate]))).toEqual(want);
    expect(Object.fromEntries(ofKind('quotient').map((c) => [`${c.q}/${c.k}`, c.gate]))).toEqual({
      '20/280': 'right', '5/50': 'right', '2/9': 'right', '300/40': 'left', '60/6': 'left', '80/8': 'left', '50/50': 'none', '7/7': 'none',
    });
  });
  it('counts only gases, and only changes volume where there is a gas', () => {
    expect(gasMoles(['CaO(s)', '2CO2(g)', '3H2O(l)', 'Cl^-(aq)'].map(term))).toBe(2);
    for (const c of ofKind('shift')) if (['squeeze', 'expand', 'argon'].includes(c.stress.kind)) expect(gasMoles([...c.eq.left, ...c.eq.right]), c.id).toBeGreaterThan(0);
    const c = ofKind('shift').find((x) => x.eq.id === 'hi')!;
    expect(() => shiftOf(c.eq, { kind: 'warm' })).toThrow();
  });
});

describe('trays', () => {
  it('repeats nothing, always has the right gate, and never has one answer for all', () => {
    for (const stage of ENERGY_STAGES) for (let seed = 1; seed <= 300; seed++) {
      const trays = pickEnergy(stage, seeded(seed));
      expect(trays).toHaveLength(5);
      const ids = trays.flatMap((t) => t.cards.map((c) => c.id));
      expect(new Set(ids).size).toBe(ids.length);
      for (const [i, t] of trays.entries()) {
        const at = `${stage.id} tray ${i} seed ${seed}`;
        expect(t.cards.length, at).toBe(stage.pools[i]!.size);
        expect(t.cards.length, at).toBeLessThanOrEqual(TRAY_MAX);
        for (const c of t.cards) expect(t.gates, at).toContain(c.gate);
        expect(new Set(t.cards.map((c) => c.gate)).size, at).toBeGreaterThanOrEqual(2);
      }
    }
  });
  it('has one id for one card', () => {
    const all = ENERGY_STAGES.flatMap((s) => s.pools.flatMap((p) => p.cards));
    for (const c of all) expect(ALL_ENERGY.find((x) => x.id === c.id), c.id).toEqual(c);
  });
  it('lets a scripted player finish every tray at each arena size', () => {
    for (const [w, h] of [[480, 270], [300, 230], [300, 340]] as const) for (const stage of ENERGY_STAGES) for (const seed of [1, 2, 3]) {
      const sim = new SorterSim(stage.spark, w, h, seeded(seed));
      for (const tray of pickEnergy(stage, seeded(seed + 50))) {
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
  const flat = (v: unknown, path = ''): [string, string][] => typeof v === 'string' ? [[path, v]] : Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`));
  const banned = /—|\bión\b|\busted\b|undefined|\[object|\bNaN\b/i;
  it('has the same lines and blanks in both languages, in Style Kit wording', () => {
    const [en, es] = [new Map(flat(VOLCANO.en)), new Map(flat(VOLCANO.es))];
    expect([...en.keys()].sort()).toEqual([...es.keys()].sort());
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of es) expect(blanks(v), k).toEqual(blanks(en.get(k)!));
    for (const line of [...en.values(), ...es.values(), ...flat(TEXT).map(([, v]) => v), ...flat(WHY).map(([, v]) => v)]) expect(line).not.toMatch(banned);
  });
  it('has a text and a reason for every word card, and no spare ones', () => {
    expect(Object.keys(TEXT).sort()).toEqual(ofKind('word').map((c) => c.key).sort());
    expect(Object.keys(WHY).sort()).toEqual([...new Set(ofKind('word').map((c) => c.why))].sort());
  });
  it('has a question and a sign for every set of gates', () => {
    for (const lang of ['en', 'es'] as const) for (const { gates } of ENERGY_STAGES.flatMap((s) => s.pools)) {
      expect(VOLCANO[lang].ask[gates[0]!], gates[0]).toBeTruthy();
      for (const g of gates) expect(gateLabel(g, lang), g).not.toBe(g);
    }
  });
  it('never gives two cards of a tray the same line, because the screen drops repeats', () => {
    for (const { cards } of ENERGY_STAGES.flatMap((s) => s.pools)) for (const lang of ['en', 'es'] as const) {
      expect(new Set(cards.map((c) => explainCard(c, lang, true)[0])).size).toBe(cards.length);
    }
  });
  it('explains every card, and holds the answer back the first time', () => {
    for (const card of ALL_ENERGY) for (const lang of ['en', 'es'] as const) {
      const [first, second] = [explainCard(card, lang, false), explainCard(card, lang, true)];
      for (const line of [...first, ...second, because(card, lang), cardHtml(card, lang)]) {
        expect(line, card.id).toBeTruthy();
        expect(line, card.id).not.toMatch(banned);
      }
      const answer = `${{ en: 'Answer', es: 'Respuesta' }[lang]}: ${gateLabel(card.gate, lang)}.`;
      expect(plain(second.join(' ')), card.id).toContain(answer);
      expect(plain(first.join(' ')), card.id).not.toContain(answer);
      // The checked tray puts its ✓ or ✕ after every <b>, so that tag is only for the gate.
      expect(cardHtml(card, lang), card.id).not.toContain('<b>');
      expect([first.length, second.length], card.id).toEqual([1, 1]);
    }
  });
});
