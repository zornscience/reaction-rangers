import { describe, expect, it } from 'vitest';
import { STAGES, check, pickTargets, solve } from '../src/chem.ts';
import { DT } from '../src/loop.ts';
import { LOUIE_FOLLOW_GAP, LOUIE_SIZE, Louie } from '../src/louie.ts';
import { ALL_FORMS, Progress, emptySave, levelFor, parseSave, xpFor } from '../src/progress.ts';
import { Run } from '../src/run.ts';
import { PLAYER, Sim, seeded, type SimInput } from '../src/sim.ts';
import { botInput } from './bot.ts';

const STILL: SimInput = { dir: 0, jumpHeld: false, jumpPressed: false };
const SIZES = [[480, 270], [300, 300]] as const;

describe('arena', () => {
  it('waits for the first move', () => {
    const sim = new Sim(STAGES[1]!, STAGES[1]!.pools[0]![0]!, 480, 270, seeded(1));
    for (let i = 0; i < 600; i++) sim.step(STILL);
    expect([sim.ticks, sim.drops.length, sim.sparks.length]).toEqual([0, 0, 0]);
    sim.step({ ...STILL, dir: 1 });
    expect(sim.ticks).toBe(1);
  });

  it('keeps the nucleus locked in the ion stage', () => {
    const stage = STAGES[2]!;
    const target = stage.pools[0]![0]!;
    const sim = new Sim(stage, target, 480, 270, seeded(3));
    const start = solve({ ...target, charge: 0 });
    expect(sim.counts).toEqual(start);
    expect([sim.toss('p'), sim.toss('n')]).toEqual([false, false]);
    let bounced = 0;
    for (let i = 0; i < 60 * 60; i++) {
      sim.step({ dir: sim.drops[0] && sim.drops[0].x < sim.x + PLAYER.w / 2 ? -1 : 1, jumpHeld: false, jumpPressed: false });
      bounced += sim.events.splice(0).filter((e) => e.kind === 'locked').length;
    }
    expect(bounced).toBeGreaterThan(3);
    expect([sim.counts.p, sim.counts.n]).toEqual([start.p, start.n]);
  });

  it('can be jumped over: a spark passes under a jump', () => {
    const sim = new Sim(STAGES[1]!, STAGES[1]!.pools[0]![0]!, 480, 270, seeded(1));
    sim.started = true;
    sim.counts.e = 5;
    sim.sparks = [{ id: 1, x: sim.x + 60, y: sim.floorY - 7, dir: -1 }];
    let lost = false;
    for (let i = 0; i < 90; i++) {
      const near = sim.sparks[0] && sim.sparks[0].x - sim.x < 45;
      sim.drops = [];
      sim.step({ dir: 0, jumpHeld: true, jumpPressed: !!near && sim.onFloor });
      lost ||= sim.events.splice(0).some((e) => e.kind === 'spark');
    }
    expect(lost).toBe(false);
  });

  it('can always be finished: a scripted player builds every target', () => {
    for (const [w, h] of SIZES) {
      for (const stage of STAGES) {
        for (const target of stage.pools.flat()) {
          for (const seed of [1, 2, 3]) {
            const sim = new Sim(stage, target, w, h, seeded(seed * 97));
            let t = 0;
            while (!check(target, sim.counts).ok && t++ < 60 * 120) sim.step(botInput(sim, target));
            expect(t, `${stage.id} ${target.z}-${target.a} ${target.charge} on ${w}`).toBeLessThan(60 * 75);
          }
        }
      }
    }
  });

  it('does not tell the player what is missing by dropping only that', () => {
    const stage = STAGES[0]!;
    const sim = new Sim(stage, { z: 6, a: 12, charge: 0 }, 480, 270, seeded(9));
    sim.counts = { p: 6, n: 6, e: 0 };
    const seen = { p: 0, n: 0, e: 0 };
    let last = 0;
    for (let i = 0; i < 60 * 120; i++) {
      sim.step({ ...STILL, dir: i === 0 ? 1 : 0 });
      sim.counts = { p: 6, n: 6, e: 0 };
      for (const d of sim.drops) if (d.id > last) { seen[d.type] += 1; last = d.id; }
    }
    expect(seen.p + seen.n).toBeGreaterThan(seen.e * 0.35);
  });
});

describe('a run', () => {
  it('costs a heart for a wrong check and ends at none', () => {
    const run = new Run(STAGES[0]!, pickTargets(STAGES[0]!, seeded(1)));
    expect(run.check({ p: 0, n: 0, e: 0 }, 10).ok).toBe(false);
    expect([run.hearts, run.misses, run.over]).toEqual([2, 1, false]);
    run.check({ p: 0, n: 0, e: 0 }, 10);
    run.check({ p: 0, n: 0, e: 0 }, 10);
    expect(run.over).toBe(true);
  });
  it('pays more for a clean first check and keeps splits', () => {
    const run = new Run(STAGES[0]!, pickTargets(STAGES[0]!, seeded(1)));
    const clean = run.check(solve(run.target), 100);
    run.next();
    run.check({ p: 0, n: 0, e: 0 }, 150);
    const second = run.check(solve(run.target), 200);
    expect(clean.xp).toBeGreaterThan(second.xp);
    expect(run.splits).toEqual([100, 200]);
    expect(run.splits[1]! * DT).toBeCloseTo(200 / 60);
  });
});

describe('progress', () => {
  const memory = (): Storage & { data: Map<string, string> } => {
    const data = new Map<string, string>();
    return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } as never;
  };
  it('levels up at 100, 250, 450 and 700 XP', () => {
    expect([2, 3, 4, 5].map(xpFor)).toEqual([100, 250, 450, 700]);
    expect([0, 99, 100, 249, 250].map(levelFor)).toEqual([1, 1, 2, 2, 3]);
  });
  it('survives a reload, under its own key prefix', () => {
    const store = memory();
    const a = new Progress(store);
    a.watch('opening');
    a.data.seen.push('atom');
    expect(a.collect(ALL_FORMS[0]!)).toBe(true);
    expect(a.collect(ALL_FORMS[0]!)).toBe(false);
    expect(a.addXp(120).unlocked.map((g) => g.id)).toEqual(['sky']);
    expect(a.finish('neutral', { ticks: 900, splits: [1, 2, 3, 4, 900], score: 5 }, true, 2)).toBe(true);
    expect(a.finish('neutral', { ticks: 800, splits: [1, 2, 3, 4, 800], score: 5 }, false, 1)).toBe(false);
    expect(a.data.stars.neutral).toBe(2); // the better result stays
    expect([...store.data.keys()].every((k) => k.startsWith('reaction-rangers.'))).toBe(true);
    expect(new Progress(store).data).toEqual(a.data);
  });
  it('only unlocks lab coats while retaining legacy eyewear in old saves', () => {
    const a = new Progress(memory());
    expect(a.addXp(5000).unlocked.map((g) => g.id)).toEqual(['sky', 'gold', 'rose']);
    expect(parseSave(JSON.stringify({ xp: 5000, goggles: 'red' })).goggles).toBe('red');
  });
  it('ignores damaged saves and gear that is not earned yet', () => {
    expect(parseSave('{oops')).toEqual(emptySave());
    expect(parseSave('[]')).toEqual(emptySave());
    expect(parseSave(JSON.stringify({ xp: -5, coat: 'gold', forms: ['x', 4], best: { neutral: { ticks: 5, splits: [1] } }, lang: 'fr' }))).toEqual(emptySave());
  });
  it('plays on when storage is blocked', () => {
    const blocked = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    const p = new Progress(blocked);
    p.addXp(30);
    expect([p.data.xp, p.persistent]).toEqual([30, false]);
  });
});

describe('Louie', () => {
  it('follows Mr. Zorn, stops a step behind and stays inside the arena', () => {
    const louie = new Louie(100);
    for (let i = 0; i < 240; i++) louie.step(300, 1, 480, DT);
    expect([louie.x, louie.running, louie.facing]).toEqual([300 - LOUIE_FOLLOW_GAP, false, 1]);
    for (let i = 0; i < 240; i++) louie.step(10, 1, 480, DT);
    expect(louie.x).toBeGreaterThanOrEqual(LOUIE_SIZE.w / 2);
    louie.step(20, 1, 480, DT); // a small step does not set Louie off
    expect(louie.running).toBe(false);
    for (let i = 0; i < 240; i++) louie.step(470, -1, 480, DT);
    expect(louie.x).toBeLessThanOrEqual(480 - LOUIE_SIZE.w / 2);
    expect(louie.facing).toBe(-1);
  });

  it('uses all four trot poses and settles back into the two idle poses', () => {
    const louie = new Louie(25);
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      louie.step(460, 1, 480, DT);
      seen.add(louie.pose(i * DT));
    }
    expect([...seen].sort()).toEqual(['run0', 'run1', 'run2', 'run3']);
    for (let i = 0; i < 240; i++) louie.step(460, 1, 480, DT);
    expect([louie.pose(0), louie.pose(0.5)]).toEqual(['stand0', 'stand1']);
  });
});
