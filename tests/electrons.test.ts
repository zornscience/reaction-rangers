import { describe, expect, it } from 'vitest';
import {
  ATOMS, HEIGHTS_STAGES, ORDER, SIDES, TENANTS, atom, atomOf, checkConfig, checkDots, checkOrder, checkPlace, configHtml, diagramHtml, dotsHtml, fillUp, measured, outer, pickTargets, placeDots,
  climbFor, scramble, spread, stageTargets, valence, type Config, type HeightsStage, type Sub, type Target,
} from '../src/electrons.ts';
import { BOX_H, ClimbSim, type ClimbEvent } from '../src/climbSim.ts';
import { FONT_CHARS } from '../src/font.ts';
import { HeightsSim, judge, solution } from '../src/heightsSim.ts';
import { HEIGHTS, answerHtml, askText, explainDots, explainFill, explainOrder, explainPlace, learned } from '../src/heightsStrings.ts';
import { Progress, parseSave, emptySave } from '../src/progress.ts';
import { REGISTRY, WORLDS } from '../src/registry.ts';
import { seeded } from '../src/sim.ts';
import { PLAYER, type SimInput } from '../src/sim.ts';
import { climbInput, heightsInput } from './bot.ts';

const LANGS = ['en', 'es'] as const;
const plain = (html: string): string => html.replace(/<[^>]+>/g, '');
const [orbitals, shorthand, valenceStage, trends] = HEIGHTS_STAGES as readonly [HeightsStage, HeightsStage, HeightsStage, HeightsStage];
const target = (st: HeightsStage, id: string): Target => stageTargets(st).find((t) => t.id === id)!;
const done = (st: HeightsStage, t: Target, sim: HeightsSim): boolean => {
  const a = atom(t.atoms[0]!);
  if (st === shorthand) return checkConfig(a.z, sim.config).ok;
  return st === valenceStage ? checkDots(a, sim.slots).ok : checkOrder(t.atoms, sim.order).ok && sim.held === null;
};
const clean = (text: string): void => {
  if (/undefined|\bNaN\b|null|—|\bión\b|\[object/.test(text)) throw new Error(text);
};

// Written by hand, not by the game's own rule.
const CONFIG: Record<string, string> = {
  H: '1s1', He: '1s2', C: '1s2 2s2 2p2', N: '1s2 2s2 2p3', Ne: '1s2 2s2 2p6', Mg: '1s2 2s2 2p6 3s2', S: '1s2 2s2 2p6 3s2 3p4', Ca: '1s2 2s2 2p6 3s2 3p6 4s2',
  Ti: '1s2 2s2 2p6 3s2 3p6 4s2 3d2', V: '1s2 2s2 2p6 3s2 3p6 4s2 3d3', Zn: '1s2 2s2 2p6 3s2 3p6 4s2 3d10', Br: '1s2 2s2 2p6 3s2 3p6 4s2 3d10 4p5',
};
const VALENCE: Record<string, number> = { H: 1, He: 2, Li: 1, Be: 2, B: 3, C: 4, N: 5, O: 6, F: 7, Ne: 8, Na: 1, Al: 3, S: 6, Ca: 2, Ga: 3, Br: 7, Kr: 8, Sr: 2, Sn: 4, I: 7, Xe: 8 };
/** First ionization energies in kJ/mol, rounded. Every energy set must follow them, not just the trend. */
const ENERGY: Record<string, number> = {
  Li: 520, B: 801, C: 1086, F: 1681, Na: 496, Mg: 738, Si: 787, P: 1012, S: 1000, Cl: 1251, Ar: 1521, K: 419, Ge: 762, Br: 1140, Rb: 403, I: 1008, Cs: 376,
};

describe('elements and filling', () => {
  it('fills lowest energy first', () => {
    for (const [s, c] of Object.entries(CONFIG)) expect(plain(configHtml(atom(s).z)), s).toBe(c);
    expect(spread('2p', 4)).toEqual([2, 1, 1]);
    expect(spread('3d', 7)).toEqual([2, 2, 1, 1, 1]);
    expect(outer(35)).toEqual({ '4s': 2, '4p': 5 });
  });
  it('counts valence electrons by group and by configuration alike', () => {
    for (const [s, n] of Object.entries(VALENCE)) expect(valence(atom(s)), s).toBe(n);
    for (const a of ATOMS) if (a.z <= 36 && (a.group < 3 || a.group > 12)) expect(Object.values(outer(a.z)).reduce((x, y) => x + y, 0), a.symbol).toBe(valence(a));
  });
  it('has each element once, in its own place', () => {
    expect(new Set(ATOMS.map((a) => a.z)).size).toBe(ATOMS.length);
    expect(new Set(ATOMS.map((a) => `${a.period}/${a.group}`)).size).toBe(ATOMS.length);
    expect(atomOf(26).symbol).toBe('Fe');
  });
  it('never asks for chromium, copper or helium, and asks at least 20 things a stage', () => {
    for (const st of HEIGHTS_STAGES) {
      expect(st.pools).toHaveLength(5);
      expect(new Set(stageTargets(st).map((t) => `${t.id}${t.clue}`)).size).toBeGreaterThanOrEqual(20);
      for (const t of stageTargets(st)) for (const s of t.atoms) expect(['Cr', 'Cu', 'He']).not.toContain(s);
    }
  });
  it('gives five different targets a run', () => {
    for (let k = 0; k < 60; k++) for (const st of HEIGHTS_STAGES) expect(new Set(pickTargets(st, seeded(k)).map((t) => t.id)).size).toBe(5);
  });
});

describe('the checks', () => {
  it('names the mistake in a diagram, arrow by arrow', () => {
    const subs = ['1s', '2s', '2p', '2p', '2p'] as const;
    expect(checkPlace(subs, [0, 0, 0, 0, 0], 0, 'up')).toBe('ok');
    expect(checkPlace(subs, [0, 0, 0, 0, 0], 0, 'down')).toBe('first');
    expect(checkPlace(subs, [1, 0, 0, 0, 0], 0, 'up')).toEqual({ mistake: 'spin', at: '1s' });
    expect(checkPlace(subs, [1, 0, 0, 0, 0], 1, 'up')).toEqual({ mistake: 'order', open: '1s', at: '2s' });
    expect(checkPlace(subs, [2, 0, 0, 0, 0], 0, 'up')).toBe('full');
    expect(checkPlace(subs, [2, 2, 0, 1, 0], 3, 'down')).toEqual({ mistake: 'hund', at: '2p' });
    expect(checkPlace(subs, [2, 2, 0, 1, 0], 4, 'up')).toBe('ok'); // any empty orbital of 2p
    expect(checkPlace(['4s', '3d'], [0, 0], 1, 'up')).toEqual({ mistake: 'order', open: '4s', at: '3d' });
    expect(climbFor(26)).toEqual(['4s', '3d', '4p']);
  });
  it('names the three mistakes of the shorthand lesson', () => {
    expect(checkConfig(9, { '1s': 2, '2p': 7 })).toMatchObject({ mistake: 'over', sub: '2p' });
    expect(checkConfig(20, { '1s': 2, '2s': 2, '2p': 6, '3s': 2, '3p': 6, '3d': 2 })).toMatchObject({ mistake: 'order', open: '4s', later: '3d' });
    expect(checkConfig(12, { '1s': 2, '2s': 2, '2p': 6, '3s': 1 })).toMatchObject({ mistake: 'few', have: 11 });
  });
  it('accepts one configuration for each atom and no other', () => {
    // Every way to fill 1s, 2s, 2p and 3s, with one more than each can hold.
    for (const z of [1, 4, 5, 8, 10, 11, 12]) {
      let right = 0;
      for (let a = 0; a <= 3; a++) for (let b = 0; b <= 3; b++) for (let c = 0; c <= 7; c++) for (let d = 0; d <= 3; d++) {
        const have: Config = { '1s': a, '2s': b, '2p': c, '3s': d };
        if (!checkConfig(z, have).ok) continue;
        right += 1;
        for (const s of ORDER) expect(have[s] ?? 0).toBe(fillUp(z)[s] ?? 0);
      }
      expect(right, String(z)).toBe(1);
    }
  });
  it('checks dots', () => {
    expect(checkDots(atom('N'), [1, 2, 1, 1]).ok).toBe(true);
    for (const dots of [[2, 2, 1, 0], [2, 0, 0, 0]]) expect(checkDots(atom('N'), dots)).toMatchObject({ mistake: 'pairs' });
    expect(checkDots(atom('Ca'), [1, 0, 0, 0])).toMatchObject({ mistake: 'few' });
    expect(checkDots(atom('Ca'), [1, 1, 1, 0])).toMatchObject({ mistake: 'many' });
    for (let n = 1; n <= 8; n++) expect(placeDots(n).reduce((a, b) => a + b)).toBe(n);
  });
  it('checks an order', () => {
    const li = ['Li', 'Na', 'K'];
    expect(checkOrder(li, li)).toEqual({ ok: true });
    expect(checkOrder(li, ['K', 'Na', 'Li'])).toMatchObject({ mistake: 'reversed' });
    expect(checkOrder(li, ['Li', 'K', 'Na'])).toMatchObject({ mistake: 'swapped', pair: ['K', 'Na'] });
    for (const t of stageTargets(trends)) for (let k = 0; k < 10; k++) expect(checkOrder(t.atoms, scramble(t, seeded(k))).ok).toBe(false);
  });
});

describe('trend questions', () => {
  it('stay in one group or one period, and go the way the trend goes', () => {
    for (const t of stageTargets(trends)) {
      const list = t.atoms.map(atom);
      const down = list.every((a) => a.group === list[0]!.group);
      expect(down || list.every((a) => a.period === list[0]!.period), t.id).toBe(true);
      const along = list.map((a) => (down ? a.period : a.group));
      // Radius grows down and to the left. Energy is the opposite. Metals react more down and to the left, halogens up.
      const nonmetal = list[0]!.group === 17 && down;
      const grows = down ? (t.trend === 'radius' || (t.trend === 'reactivity' && !nonmetal)) : t.trend === 'energy';
      along.slice(1).forEach((v, i) => expect(grows ? v > along[i]! : v < along[i]!, t.id).toBe(true));
      if (t.trend === 'reactivity') expect(list.every((a) => a.group < 3 || a.group === 17 || a.symbol === 'Al'), t.id).toBe(true);
    }
  });
  it('avoid the exceptions to the ionization energy trend, and match the lesson data', () => {
    for (const t of stageTargets(trends)) {
      if (t.trend === 'energy') {
        const values = t.atoms.map((s) => ENERGY[s]!);
        for (const v of values) expect(v, t.id).toBeGreaterThan(0);
        expect([...values].sort((a, b) => a - b), t.id).toEqual(values);
      }
      const known = measured(t);
      if (known) expect([...known].sort((a, b) => a - b), t.id).toEqual(known);
    }
    expect(stageTargets(trends).filter(measured).length).toBeGreaterThan(8);
  });
});

describe('explanations', () => {
  /** The first hint must not hold the answer. The second must. */
  const pair = (st: HeightsStage, t: Target, say: (lang: 'en' | 'es', again: boolean) => string[]): void => {
    for (const lang of LANGS) {
      const [early, late] = [say(lang, false).join(' '), say(lang, true).join(' ')];
      clean(early);
      clean(late);
      const answer = answerHtml(st.id, t);
      if (early.includes(answer) || !late.includes(answer)) throw new Error(`${t.id}: ${early} / ${late}`);
      clean(learned(st.id, t, lang) + askText(t, lang));
    }
  };
  it('cover every kind of wrong notation', () => {
    const seen = new Set<string>();
    for (const t of stageTargets(shorthand)) {
      const { z } = atom(t.atoms[0]!);
      const rng = seeded(z);
      for (let k = 0; k < 60; k++) {
        const have: Config = {};
        for (const s of ORDER.slice(0, 7)) have[s] = Math.max(0, (fillUp(z)[s] ?? 0) + Math.round(rng() * 1.6 - 0.8));
        const r = checkConfig(z, have);
        if (r.ok) continue;
        seen.add(r.mistake);
        pair(shorthand, t, (lang, again) => explainFill(t, r, lang, again));
      }
    }
    expect([...seen].sort()).toEqual(['few', 'many', 'order', 'over']);
  });
  it('cover every wrong arrow, and only the second one says where the next goes', () => {
    const seen = new Set<string>();
    for (const t of stageTargets(orbitals)) {
      const sim = new ClimbSim(t, 480, 270, seeded(1));
      const subs = sim.ledges.map((l) => l.sub);
      while (sim.left > 0) {
        for (let i = 0; i < subs.length; i++) for (const spin of ['up', 'down'] as const) {
          const r = checkPlace(subs, sim.slots, i, spin);
          if (typeof r === 'string') continue;
          seen.add(r.mistake);
          for (const lang of LANGS) {
            const [early, late] = [explainPlace(t, r, sim.next, lang, false), explainPlace(t, r, sim.next, lang, true)];
            clean([...early, ...late].join(' '));
            expect([early.length, late.length]).toEqual([1, 2]);
            expect(late[1]).toContain(sim.next.sub);
          }
        }
        const { slot } = sim.next;
        sim.slots[slot]! += 1;
        sim.left -= 1;
      }
    }
    expect([...seen].sort()).toEqual(['hund', 'order', 'spin']);
  });
  it('cover every wrong set of dots', () => {
    for (const t of stageTargets(valenceStage)) for (let k = 0; k < 81; k++) {
      const dots = [k % 3, Math.floor(k / 3) % 3, Math.floor(k / 9) % 3, Math.floor(k / 27)];
      const r = checkDots(atom(t.atoms[0]!), dots);
      if (!r.ok) pair(valenceStage, t, (lang, again) => explainDots(t, r, lang, again));
    }
  });
  it('cover every wrong order', () => {
    for (const t of stageTargets(trends)) for (let k = 0; k < 24; k++) {
      const r = checkOrder(t.atoms, scramble(t, seeded(k)));
      if (!r.ok) pair(trends, t, (lang, again) => explainOrder(t, r, lang, again));
    }
  });
  it('say what the lessons say', () => {
    const ca = checkConfig(20, { ...fillUp(18), '3d': 2 });
    expect(!ca.ok && explainFill(target(shorthand, 'Ca'), ca, 'en', false)[0]).toContain('4s is lower in energy than 3d');
    expect(plain(diagramHtml(26, 18))).toBe('↑↓4s↑↓↑↑↑↑3d');
    expect(dotsHtml('O', placeDots(6)).match(/<u>/g)).toHaveLength(6);
  });
});

describe('the tower', () => {
  const still = { dir: 0, jumpHeld: false, jumpPressed: false } as const;
  const press = { dir: 0, jumpHeld: true, jumpPressed: true } as const;
  for (const [w, h] of [[480, 270], [300, 230], [300, 340]] as const) {
    it(`lets a careful player finish every target at ${w} x ${h}`, () => {
      for (const st of [shorthand, valenceStage, trends]) for (const [k, t] of stageTargets(st).entries()) {
        const sim = new HeightsSim(st, t, w, h, seeded(k + 1));
        sim.stations.forEach((s, i) => {
          expect(s.x - s.w / 2, t.id).toBeGreaterThanOrEqual(2);
          expect(s.x + s.w / 2, t.id).toBeLessThanOrEqual(w - 2);
          if (i > 0) expect(s.x - sim.stations[i - 1]!.x, t.id).toBeGreaterThanOrEqual(24);
        });
        while (!done(st, t, sim) && sim.ticks < 60 * 90) {
          sim.step(heightsInput(sim, t));
          for (const e of sim.events.splice(0)) if (e.kind === 'send') expect(judge(sim, t, e.slot), t.id).not.toBe('over');
        }
        expect(done(st, t, sim), `${st.id} ${t.id}`).toBe(true);
      }
    });
  }
  it('waits for the first press', () => {
    const sim = new HeightsSim(shorthand, target(shorthand, 'C'), 480, 270, seeded(1));
    for (let i = 0; i < 100; i++) sim.step(still);
    expect(sim.ticks).toBe(0);
    sim.step(press);
    expect(sim.ticks).toBe(1);
  });
  it('sends many while the button is held in the shorthand stage only', () => {
    const count = (st: HeightsStage, id: string): number => {
      const sim = new HeightsSim(st, target(st, id), 480, 270, seeded(1));
      sim.step(press);
      for (let i = 0; i < 60; i++) sim.step({ ...still, jumpHeld: true });
      return sim.slots.reduce((a, b) => a + b, 0);
    };
    expect(count(shorthand, 'O')).toBe(2); // starts under 3s, and holding stops when it is full
    expect(count(valenceStage, 'O')).toBe(1);
  });
  it('calls one too many at once, and a finished atom at once, whatever the order of building', () => {
    const put = (st: HeightsStage, id: string, ...slots: number[]): (string | null)[] => {
      const t = target(st, id);
      const sim = new HeightsSim(st, t, 480, 270, seeded(1));
      return slots.map((i) => {
        sim.slots[i]! += 1;
        return judge(sim, t, i);
      });
    };
    // Tubes are 1s 2s 2p 3s 3p 3d 4s. Sides are left, top, bottom, right.
    expect(put(shorthand, 'Be', 1, 1, 0, 0)).toEqual([null, null, null, 'built']);
    expect(put(shorthand, 'Be', 0, 0, 0)).toEqual([null, null, 'over']);
    expect(put(shorthand, 'Ca', 5)).toEqual(['over']);
    expect(put(valenceStage, 'N', 0, 1, 2, 3, 3)).toEqual([null, null, null, null, 'built']);
    expect(put(valenceStage, 'C', 0, 0)).toEqual([null, 'over']);
  });
  it('has a reason for every electron too many', () => {
    for (const st of [shorthand, valenceStage]) for (const t of stageTargets(st)) for (let seed = 0; seed < 12; seed++) {
      const a = atom(t.atoms[0]!);
      const rng = seeded(seed + a.z * 50);
      const sim = new HeightsSim(st, t, 480, 270, rng);
      for (;;) {
        const i = Math.floor(rng() * sim.slots.length);
        if (st !== shorthand && sim.slots[i] === 2) continue;
        sim.slots[i]! += 1;
        const verdict = judge(sim, t, i);
        expect(verdict === 'built').toBe(done(st, t, sim));
        if (verdict === 'built') break;
        if (verdict !== 'over') continue;
        const r = st === shorthand ? checkConfig(a.z, sim.config) : checkDots(a, sim.slots);
        expect(!r.ok && r.mistake !== 'few', t.id).toBe(true);
        sim.slots[i]! -= 1;
      }
    }
  });
  it('swaps two atoms, and a spark drops the one he holds', () => {
    const sim = new HeightsSim(trends, target(trends, 'radius:Li<Na<K'), 480, 270, seeded(1));
    const before = [...sim.order];
    sim.x = sim.stations[0]!.x - 10;
    sim.step(press);
    expect(sim.held).toBe(0);
    sim.x = sim.stations[2]!.x - 10;
    sim.step(press);
    expect([sim.held, ...sim.order]).toEqual([null, before[2], before[1], before[0]]);
    sim.step(press);
    sim.bolts = [{ id: 1, x: sim.x + 10, y: 180 }];
    for (let i = 0; i < 30; i++) sim.step(still);
    expect(sim.held).toBe(null);
    expect([...sim.order].sort()).toEqual([...before].sort());
  });
  it('knows its own answers', () => {
    for (const st of [shorthand, valenceStage]) for (const t of stageTargets(st)) {
      const sim = new HeightsSim(st, t, 480, 270, seeded(1));
      expect(done(st, t, sim)).toBe(false);
      sim.slots = solution(sim, t);
      expect(done(st, t, sim), t.id).toBe(true);
    }
    expect(SIDES).toHaveLength(4);
  });
});

describe('the climb', () => {
  const still: SimInput = { dir: 0, jumpHeld: false, jumpPressed: false };
  const jump: SimInput = { ...still, jumpHeld: true, jumpPressed: true };
  const kinds = (sim: ClimbSim): string[] => sim.events.splice(0).map((e: ClimbEvent) => e.kind);
  const wait = (sim: ClimbSim, n: number): void => { for (let i = 0; i < n; i++) sim.step(still); };
  for (const [w, h] of [[480, 270], [300, 230], [300, 340]] as const) {
    it(`fits and lets a careful player finish every atom at ${w} x ${h}`, () => {
      for (const [k, t] of stageTargets(orbitals).entries()) {
        const sim = new ClimbSim(t, w, h, seeded(k + 1));
        for (const a of sim.ledges) {
          expect(a.x - a.w / 2).toBeGreaterThanOrEqual(14); // clear of the energy arrow
          expect(a.x + a.w / 2).toBeLessThanOrEqual(w);
          expect(a.y - PLAYER.h).toBeGreaterThanOrEqual(0); // his head fits over the highest one
          for (const b of sim.ledges) if (a !== b) expect(Math.abs(a.x - b.x) >= a.w || Math.abs(a.y - b.y) >= BOX_H, `${a.sub} ${b.sub}`).toBe(true);
        }
        while (!sim.halt && sim.ticks < 60 * 60) {
          const input = climbInput(sim);
          if (input.put) sim.put(input.put);
          sim.step(input);
          expect(kinds(sim)).not.toContain('wrong');
        }
        expect(sim.halt, t.id).toBe(true);
        expect(sim.slots.reduce((x, y) => x + y)).toBe(atom(t.atoms[0]!).z - t.core);
      }
    });
    it(`lands on the lowest box with one tap of the jump button at ${w} x ${h}`, () => {
      for (const id of ['C', 'Na', 'Fe']) {
        const sim = new ClimbSim(target(orbitals, id), w, h, seeded(1));
        sim.step(jump);
        wait(sim, 90);
        expect(sim.on, id).toBe(0);
      }
    });
  }
  it('puts height in order of energy, with 3d just above 4s', () => {
    const sim = new ClimbSim(target(orbitals, 'Fe'), 480, 270, seeded(1));
    const y = (s: Sub): number => sim.ledges.find((l) => l.sub === s)!.y;
    expect(y('4s')).toBeGreaterThan(y('3d'));
    expect(y('4s') - y('3d')).toBeLessThan(y('3d') - y('4p'));
  });
  it('drops a wrong arrow back out and keeps the rest', () => {
    const sim = new ClimbSim(target(orbitals, 'C'), 480, 270, seeded(1));
    sim.put('up');
    expect(kinds(sim)).toEqual(['nudge']); // still on the street
    sim.step(jump);
    sim.put('up');
    wait(sim, 90);
    expect(kinds(sim)).toEqual(['jump', 'land']); // a press in the air does nothing
    sim.put('down');
    sim.put('up');
    sim.put('up');
    expect(kinds(sim)).toEqual(['nudge', 'placed', 'wrong']);
    expect([sim.slots[0], sim.left]).toEqual([1, 5]);
    wait(sim, 120);
    expect(sim.dropping).toBe(null);
    sim.put('down');
    expect(kinds(sim)).toEqual(['placed']);
    sim.drop();
    wait(sim, 60);
    expect(sim.on).toBe('street');
  });
  it('keeps him on his ledge when the screen turns', () => {
    const sim = new ClimbSim(target(orbitals, 'O'), 480, 270, seeded(1));
    sim.step(jump);
    wait(sim, 90);
    sim.resize(300, 320);
    wait(sim, 5);
    expect(sim.on).toBe(0);
  });
});

describe('words and saving', () => {
  const flat = (v: unknown, path = ''): [string, string][] => typeof v === 'string' ? [[path, v]] : Object.entries(v as object).flatMap(([k, x]) => flat(x, `${path}.${k}`));
  it('has the same lines and blanks in both languages, in Style Kit wording', () => {
    const [en, es] = [new Map(flat(HEIGHTS.en)), new Map(flat(HEIGHTS.es))];
    expect([...es.keys()]).toEqual([...en.keys()]);
    const blanks = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of en) expect(blanks(es.get(k)!), k).toEqual(blanks(v));
    for (const text of [...en.values(), ...es.values()]) expect(text).not.toMatch(/—|\bión\b|\busted\b|período|apantalla/i);
    for (const lang of LANGS) for (const key of ['fullPop', 'lostPop', 'swapPop', 'missPop'] as const) for (const ch of HEIGHTS[lang][key]) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
    for (const lang of LANGS) for (const text of Object.values(HEIGHTS[lang].nudge)) for (const ch of text) if (ch !== ' ') expect(FONT_CHARS, ch).toContain(ch);
  });
  it('shares no stage id with another world, and saves housed elements', () => {
    const ids = WORLDS.flatMap((w) => REGISTRY[w].stages.map((st) => st.id));
    expect(new Set(ids).size).toBe(ids.length);
    const box = new Map<string, string>();
    const p = new Progress({ getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) });
    expect([p.find('heights', 'C'), p.find('heights', 'C')]).toEqual([true, false]);
    expect(parseSave(JSON.stringify({ ...emptySave(), found: { heights: ['C', 'Xx'] } })).found.heights).toEqual(['C']);
    expect(TENANTS.length).toBeGreaterThan(40);
  });
});
