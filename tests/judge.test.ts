import { describe, expect, it } from 'vitest';
import { GOALS } from '../src/goals.ts';
import { harborInput } from './bot.ts';
import { HarborSim } from '../src/harborSim.ts';
import { HARBOR_STAGES, stageCompounds } from '../src/ionic.ts';
import { FIRST_TICK, Judge, SETTLE, countVerdict, tickGap } from '../src/judge.ts';
import { DT } from '../src/loop.ts';
import { ForestSim } from '../src/forestSim.ts';
import { FOREST_STAGES, answerFor, stageTargets } from '../src/molecules.ts';
import { COATS, Progress, emptySave, parseSave } from '../src/progress.ts';
import { REGISTRY, WORLDS } from '../src/registry.ts';
import { makeCode, readCode } from '../src/saveCode.ts';
import { PLAYER, seeded } from '../src/sim.ts';

const still = { dir: 0, jumpHeld: false, jumpPressed: false } as const;

describe('judging a build as it is made', () => {
  it('compares counted parts', () => {
    expect([countVerdict([1, 2], [1, 2]), countVerdict([1, 1], [1, 2]), countVerdict([0, 3], [1, 2])]).toEqual(['right', 'open', { over: 1 }]);
  });
  it('ticks faster as the countdown runs out, and never as one long buzz', () => {
    const total = 4;
    const at: number[] = [];
    for (let left = total - FIRST_TICK; left > 0; left -= tickGap({ left, total })) at.push(left);
    const gaps = at.slice(1).map((t, i) => at[i]! - t);
    expect(gaps.every((g, i) => g > 0.15 && (i === 0 || g < gaps[i - 1]!))).toBe(true);
    expect(at.length).toBeGreaterThan(5);
  });
  it('accepts a right build only after it has stood, and not one that was passed by', () => {
    const j = new Judge();
    for (let i = 0; i < SETTLE / DT - 2; i++) expect(j.step('right', 200)).toBeNull();
    j.added('open', 200, 480, 1);
    for (let i = 0; i < SETTLE / DT - 2; i++) expect(j.step('right', 200)).toBeNull();
    for (let i = 0; i < 4 && !j.halt; i++) j.step('right', 200);
    expect(j.halt).toBe('built');
  });
  it('always leaves time to run to the pad, from any place, at both speeds', () => {
    for (const w of [300, 480]) for (const speed of [1, 0.6]) for (let me = 10; me < w - 10; me += 10) {
      const j = new Judge();
      for (let round = 0; round < 2; round++) {
        expect(j.added({ over: 0 }, me, w, speed)).toEqual({ kind: 'over', part: 0 });
        const o = j.overload!;
        expect(o.total).toBeGreaterThan(Math.abs(o.x - me) / PLAYER.speed + 0.7);
        j.reset();
      }
    }
  });
  it('Ion Harbor: every crate opens by itself for a careful player', () => {
    for (const st of HARBOR_STAGES) for (const c of stageCompounds(st).slice(0, 4)) {
      const sim = new HarborSim(st, c, 480, 270, seeded(5));
      while (!sim.judge.halt && sim.ticks < 60 * 90) sim.step(harborInput(sim, c));
      expect(sim.judge.halt, c.id).toBe('built');
    }
  });
  it('Bond Forest: only Lewis structures move on by themselves', () => {
    for (const st of FOREST_STAGES) {
      const t = stageTargets(st)[0]!;
      const sim = new ForestSim(st, t, 480, 270, seeded(5));
      sim.vals = answerFor(t);
      sim.step({ ...still, dir: 1 });
      sim.burrs = [];
      for (let i = 0; i < 60; i++) sim.step(still);
      expect(sim.judge.halt, st.id).toBe(st.id === 'lewis' ? 'built' : null);
    }
  });
});

describe('the goals', () => {
  const ids = WORLDS.flatMap((w) => REGISTRY[w].stages.map((s) => s.id));
  it('cover every stage in both languages, short enough for the bar', () => {
    for (const lang of ['en', 'es'] as const) for (const id of ids) {
      const g = GOALS[lang][id];
      expect(g.now.length, `${lang} ${id}`).toBeLessThanOrEqual(62);
      for (const line of [g.now, g.act, g.risk, ...(g.keys ?? []).flat()]) expect(line).not.toMatch(/—|→|\bión\b|\busted\b|^$/);
      expect(GOALS.es[id].keys?.map(([k]) => k)).toEqual(GOALS.en[id].keys?.map(([k]) => k));
    }
  });
});

describe('rewards', () => {
  const store = (): Pick<Storage, 'getItem' | 'setItem'> => {
    const box = new Map<string, string>();
    return { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => void box.set(k, v) };
  };
  it('keeps gold cards and pays the warm-up bonus once a day', () => {
    const at = store();
    const p = new Progress(at);
    p.find('harbor', 'Na:Cl');
    expect([p.gild('harbor', 'Na:Cl'), p.gild('harbor', 'Na:Cl'), p.isGold('ridge', 'Na:Cl')]).toEqual([true, false, false]);
    expect([p.dailyBonus(100), p.dailyBonus(100), p.dailyBonus(101)]).toEqual([true, false, true]);
    expect(new Progress(at).isGold('harbor', 'Na:Cl')).toBe(true);
    expect(parseSave(JSON.stringify({ gold: ['nowhere/x', 4], bonusDay: -3 }))).toEqual(emptySave());
  });
  it('fits every coat in the save code', () => {
    expect(COATS.length).toBeLessThanOrEqual(8);
    for (const g of COATS) expect(readCode(makeCode({ ...emptySave(), xp: 5000, coat: g.id }))).toMatchObject({ coat: g.id });
  });
});
