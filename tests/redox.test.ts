import { describe, expect, it } from 'vitest';
import { contents, read } from '../src/equations.ts';
import { FONT_CHARS } from '../src/font.ts';
import { ALL_REDOX, REDOX_STAGES, changes, diagnose, numberCard, numbers, pickTrays, signed, solving, type NumberCard, type RedoxCard } from '../src/redox.ts';
import { TRAY_MAX, checkTray, drawCards, type SortCard } from '../src/sorter.ts';
import { SorterSim } from '../src/sorterSim.ts';
import { SPARK, because, cardHtml, cardTag, explainCard, gateLabel } from '../src/sparkStrings.ts';
import { sorterInput } from './bot.ts';

const seeded = (seed: number) => (): number => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const still = { dir: 0 as const, jumpHeld: false, jumpPressed: false };
const plain = (s: string): string => s.replace(/<[^>]+>/g, '');
const ofKind = <K extends RedoxCard['kind']>(kind: K) => ALL_REDOX.filter((c): c is Extract<RedoxCard, { kind: K }> => c.kind === kind);

describe('oxidation numbers', () => {
  // Worked out by hand, not copied from the game's output.
  const known: [string, number, Record<string, number>][] = [
    ['O2', 0, { O: 0 }], ['Fe', 3, { Fe: 3 }], ['S', -2, { S: -2 }], ['H2O', 0, { H: 1, O: -2 }],
    ['CH4', 0, { C: -4, H: 1 }], ['NH3', 0, { N: -3, H: 1 }], ['CO', 0, { C: 2, O: -2 }], ['N2O', 0, { N: 1, O: -2 }],
    ['Fe2O3', 0, { Fe: 3, O: -2 }], ['H2SO4', 0, { H: 1, S: 6, O: -2 }], ['H2SO3', 0, { H: 1, S: 4, O: -2 }], ['HNO3', 0, { H: 1, N: 5, O: -2 }],
    ['HNO2', 0, { H: 1, N: 3, O: -2 }], ['H3PO4', 0, { H: 1, P: 5, O: -2 }], ['KClO3', 0, { K: 1, Cl: 5, O: -2 }], ['KMnO4', 0, { K: 1, Mn: 7, O: -2 }],
    ['NO3', -1, { N: 5, O: -2 }], ['NH4', 1, { N: -3, H: 1 }], ['SO4', -2, { S: 6, O: -2 }], ['PO4', -3, { P: 5, O: -2 }],
    ['MnO4', -1, { Mn: 7, O: -2 }], ['Cr2O7', -2, { Cr: 6, O: -2 }], ['CuSO4', 0, { Cu: 2, S: 6, O: -2 }], ['Cu(NO3)2', 0, { Cu: 2, N: 5, O: -2 }],
    ['FeCl3', 0, { Fe: 3, Cl: -1 }], ['CaCO3', 0, { Ca: 2, C: 4, O: -2 }], ['C2H4', 0, { C: -2, H: 1 }], ['HgO', 0, { Hg: 2, O: -2 }],
  ];
  it.each(known)('%s with charge %i', (formula, charge, want) => {
    expect(Object.fromEntries(numbers(formula, charge))).toEqual(want);
  });
  it('gives whole numbers that add up on every card', () => {
    for (const c of ofKind('number')) {
      const all = numbers(c.sp.formula, c.sp.charge);
      expect([...contents(c.sp.formula)].reduce((s, [el, n]) => s + n * all.get(el)!, 0), c.id).toBe(c.sp.charge);
      expect(Number.isInteger(c.n), c.id).toBe(true);
    }
  });
  it('names the mistake behind a wrong gate', () => {
    expect(diagnose(numberCard('O2:O'), '−2')).toBe('free');
    expect(diagnose(numberCard('Fe2O3:Fe'), '+6')).toBe('undivided');
    expect(diagnose(numberCard('SO4^2-:S'), signed(8))).toBe('other'); // never offered as a gate
    expect(diagnose(numberCard('NH4^+:N'), '−4')).toBe('charge');
    expect(diagnose(numberCard('CO2:C'), '+2')).toBe('once');
    expect(diagnose(numberCard('CO2:C'), '−4')).toBe('sign');
    expect(solving(numberCard('H2SO4:S'))).toMatchObject({ sum: '2(+1) + x + 4(−2) = 0', known: -6, count: 1 });
  });
});

describe('what is oxidized and reduced', () => {
  it('sorts changes by electrons, and the electrons balance the charge', () => {
    const lose = 'Na>Na^+ K>K^+ Mg>Mg^2+ Ca>Ca^2+ Li>Li^+ Zn>Zn^2+ Al>Al^3+ Fe>Fe^2+ Cu>Cu^2+ Fe^2+>Fe^3+ Cu^+>Cu^2+ Sn^2+>Sn^4+ 2Cl^->Cl2 2Br^->Br2 H2>2H^+'.split(' ');
    for (const c of ofKind('change')) {
      expect(c.gate, c.id).toBe(lose.includes(c.id) ? 'oxidation' : 'reduction');
      const count = (s: typeof c.from): number => s.coef * [...contents(s.formula).values()][0]!;
      expect(count(c.from), c.id).toBe(count(c.to));
      expect(c.n).toBeGreaterThan(0);
    }
  });
  it('agrees with a hand-made list of the reactions that are not redox', () => {
    const not = [
      'AgNO3+NaCl>AgCl+NaNO3', 'NaOH+HCl>NaCl+H2O', 'BaCl2+Na2SO4>BaSO4+2NaCl', 'CaCl2+Na2CO3>CaCO3+2NaCl', 'MgO+2HCl>MgCl2+H2O', 'KOH+HCl>KCl+H2O',
      'CaCO3>CaO+CO2', 'CaO+H2O>Ca(OH)2', 'H2CO3>H2O+CO2', 'SO3+H2O>H2SO4', 'Mg(OH)2>MgO+H2O', 'Fe2O3+6HCl>2FeCl3+3H2O',
      'CaO+CO2>CaCO3', 'H2SO4+2NaOH>Na2SO4+2H2O', '2Al(OH)3>Al2O3+3H2O', 'CaCO3+2HCl>CaCl2+H2O+CO2',
    ];
    expect(ofKind('reaction').filter((c) => c.gate === 'notRedox').map((c) => c.id).sort()).toEqual([...not].sort());
  });
  it('uses balanced reactions, and the free-element clue holds for each of them', () => {
    for (const c of ofKind('reaction')) {
      const { eq } = c;
      const total = new Map<string, number>();
      eq.formulas.forEach((f, i) => contents(f).forEach((n, el) => total.set(el, (total.get(el) ?? 0) + (i < eq.left ? 1 : -1) * n * eq.answer[i]!)));
      expect([...total.values()].every((n) => n === 0), c.id).toBe(true);
      expect(eq.formulas.some((f) => contents(f).size === 1), c.id).toBe(c.gate === 'redox');
    }
  });
  it('always has oxidation and reduction together', () => {
    for (const c of ofKind('reaction')) {
      const all = changes(c.eq);
      expect(all.some((x) => x.after > x.before), c.id).toBe(all.some((x) => x.after < x.before));
    }
    const iron = Object.fromEntries(changes(read('Fe2O3+3CO>2Fe+3CO2')).map((x) => [x.el, [x.before, x.after]]));
    expect(iron).toEqual({ Fe: [3, 0], O: [-2, -2], C: [2, 4] });
  });
});

describe('trays', () => {
  it('needs two gates or more, repeats nothing, and always has the right gate', () => {
    for (const stage of REDOX_STAGES) for (let seed = 1; seed <= 300; seed++) {
      const trays = pickTrays(stage, seeded(seed));
      expect(trays).toHaveLength(5);
      const ids = trays.flatMap((t) => t.cards.map((c) => c.id));
      expect(new Set(ids).size).toBe(ids.length);
      for (const [i, t] of trays.entries()) {
        const at = `${stage.id} tray ${i} seed ${seed}`;
        expect(t.cards.length, at).toBeGreaterThanOrEqual(2);
        expect(t.cards.length, at).toBeLessThanOrEqual(TRAY_MAX);
        if (stage.id !== 'upDown') expect(t.cards.length, at).toBe(stage.sizes[i]);
        expect(new Set(t.gates).size, at).toBe(t.gates.length);
        expect(t.gates.length, at).toBeLessThanOrEqual(TRAY_MAX);
        if (stage.id === 'oxNumbers') expect(t.gates, at).toHaveLength(4);
        for (const c of t.cards) expect(t.gates, at).toContain(c.gate);
        expect(new Set(t.cards.map((c) => c.gate)).size, at).toBeGreaterThanOrEqual(2);
        for (const id of t.finds) expect(ALL_REDOX.some((c) => c.id === id), id).toBe(true);
      }
    }
  });
  it('asks for each answer about as often as the other, however many cards the pool has', () => {
    const pool: SortCard[] = ['a', 'a', 'a', 'a', 'a', 'b', 'b', 'b'].map((gate, i) => ({ id: `${i}`, gate }));
    let a = 0;
    for (let seed = 1; seed <= 3000; seed++) a += drawCards(pool, 3, seeded(seed), new Set()).filter((c) => c.gate === 'a').length;
    expect(a / 9000).toBeGreaterThan(0.46);
    expect(a / 9000).toBeLessThan(0.54);
  });
  it('tells wrong cards from cards not sorted yet', () => {
    const tray = { gates: ['a', 'b'], cards: [{ id: '1', gate: 'a' }, { id: '2', gate: 'b' }, { id: '3', gate: 'b' }], finds: [] };
    expect(checkTray(tray, ['a', 'b', 'b'])).toEqual({ ok: true, wrong: [], unsorted: [] });
    expect(checkTray(tray, ['b', null, 'b'])).toEqual({ ok: false, wrong: [0], unsorted: [1] });
  });
});

describe('the sorting floor', () => {
  it('lets a scripted player finish every tray at each arena size', () => {
    for (const [w, h] of [[480, 270], [300, 230], [300, 340]] as const) for (const stage of REDOX_STAGES) for (const seed of [1, 2, 3]) {
      const sim = new SorterSim(stage.spark, w, h, seeded(seed));
      for (const tray of pickTrays(stage, seeded(seed + 50))) {
        sim.setTray(tray.cards.length, tray.gates.length);
        const sent = (): (string | null)[] => sim.placed.map((g) => (g === null ? null : tray.gates[g]!));
        let steps = 0;
        while (!checkTray(tray, sent()).ok && steps++ < 60 * 60) sim.step(sorterInput(sim, tray));
        expect(checkTray(tray, sent()).ok, `${stage.id} at ${w}x${h}`).toBe(true);
      }
    }
  });
  it('waits for the first press', () => {
    const sim = new SorterSim(5, 480, 270, seeded(1));
    sim.setTray(3, 2);
    for (let i = 0; i < 900; i++) sim.step(still);
    expect([sim.ticks, sim.sparks.length]).toEqual([0, 0]);
  });
  it('gives back only the last card after a spark, and then leaves him alone for a moment', () => {
    const sim = new SorterSim(0, 480, 270, seeded(1));
    sim.setTray(3, 2);
    for (let i = 0; i < 2; i++) {
      sim.step({ dir: 0, jumpHeld: true, jumpPressed: true });
      for (let k = 0; k < 30; k++) sim.step(still);
    }
    expect(sim.current).toBe(2);
    sim.sparks = [{ id: 1, x: sim.x + 10, y: 150 }, { id: 2, x: sim.x + 12, y: 145 }];
    for (let i = 0; i < 90; i++) sim.step(still);
    expect(sim.placed.map((p) => p !== null)).toEqual([true, false, false]);
    expect(sim.current).toBe(1);
  });
  it('brings any card back for free', () => {
    const sim = new SorterSim(0, 480, 270, seeded(1));
    sim.setTray(2, 2);
    sim.step({ dir: 0, jumpHeld: true, jumpPressed: true });
    expect([sim.pick(0), sim.current, sim.placed]).toEqual([true, 0, [null, null]]);
    expect([sim.pick(0), sim.pick(9)]).toEqual([false, false]);
  });
});

describe('words', () => {
  const flat = (v: unknown, path = ''): [string, string][] => typeof v === 'string' ? [[path, v]] : Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`));
  const banned = /—|\bión\b|\busted\b|estado de oxidación|undefined|\[object|\bNaN\b/i;
  it('has the same lines and blanks in both languages, in Style Kit wording', () => {
    const [en, es] = [new Map(flat(SPARK.en)), new Map(flat(SPARK.es))];
    // OIL RIG has no Spanish version, so its rule is the one line that is missing.
    expect([...en.keys()].filter((k) => !es.has(k))).toEqual(['.stageInfo.loseGain.rules.2']);
    expect([...es.keys()].filter((k) => !en.has(k))).toEqual([]);
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of es) expect(blanks(v), k).toEqual(blanks(en.get(k)!));
    for (const line of [...en.values(), ...es.values()]) expect(line).not.toMatch(banned);
    for (const lang of ['en', 'es'] as const) for (const key of ['emptyPop', 'sortPop', 'lostPop', 'missPop'] as const) for (const ch of SPARK[lang][key]) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
  });
  it('explains every mistake, and holds the answer back the first time', () => {
    for (const stage of REDOX_STAGES) for (let seed = 1; seed <= 60; seed++) for (const tray of pickTrays(stage, seeded(seed))) for (const card of tray.cards) for (const gate of tray.gates) for (const lang of ['en', 'es'] as const) {
      if (gate === card.gate) continue;
      const [first, second] = [explainCard(card, gate, lang, false), explainCard(card, gate, lang, true)];
      for (const line of [...first, ...second, because(card, lang), cardHtml(card), cardTag(card), gateLabel(card.gate, lang)]) expect(line, `${card.id} at ${gate}`).not.toMatch(banned);
      expect([...first, ...second].every(Boolean), `${card.id} at ${gate}`).toBe(true);
      const text = plain(first.join(' '));
      if (card.kind === 'number') {
        expect(text, card.id).not.toContain(`x = ${card.gate}`);
        expect(plain(second.join(' ')), card.id).toContain(card.gate);
      }
      if (card.kind === 'element') expect(text, card.id).not.toMatch(/ → /);
      if (card.kind === 'reaction') expect(text, card.id).not.toMatch(/so it is|así que es |así que no es/);
    }
  });
  it('never offers a gate with no number on it', () => {
    for (const c of ALL_REDOX.filter((x): x is NumberCard => x.kind === 'number')) expect(c.gate, c.id).toMatch(/^(0|[+−][1-7])$/);
  });
});
