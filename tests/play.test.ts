import { describe, expect, it } from 'vitest';
import { STAGES, isBuilt, pickTargets, solve } from '../src/chem.ts';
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
      if (sim.overload || sim.halt) sim.restart(); // caught an electron, or finished the ion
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
    let overs = 0;
    let atoms = 0;
    for (const [w, h] of SIZES) {
      for (const stage of STAGES) {
        for (const target of stage.pools.flat()) {
          for (const seed of [1, 2, 3]) {
            const sim = new Sim(stage, target, w, h, seeded(seed * 97));
            let t = 0;
            while (sim.halt !== 'built' && t++ < 60 * 120) {
              sim.step(botInput(sim, target));
              expect(sim.halt).not.toBe('late');
              overs += sim.events.splice(0).filter((e) => e.kind === 'over').length;
            }
            expect(isBuilt(target, sim.counts)).toBe(true);
            atoms += 1;
            expect(t, `${stage.id} ${target.z}-${target.a} ${target.charge} on ${w}`).toBeLessThan(60 * 75);
          }
        }
      }
    }
    // One too many can be avoided: this player sees only about a second ahead and rarely slips.
    expect(overs / atoms).toBeLessThan(0.03);
  });

  it('does not tell the player what is missing by dropping only that', () => {
    const stage = STAGES[0]!;
    const sim = new Sim(stage, { z: 6, a: 12, charge: 0 }, 480, 270, seeded(9));
    sim.counts = { p: 6, n: 6, e: 0 };
    const seen = { p: 0, n: 0, e: 0 };
    let last = 0;
    for (let i = 0; i < 60 * 120; i++) {
      if (sim.overload) sim.restart();
      sim.step({ ...STILL, dir: sim.started ? 0 : 1 });
      sim.counts = { p: 6, n: 6, e: 0 };
      for (const d of sim.drops) if (d.id > last) { seen[d.type] += 1; last = d.id; }
    }
    expect(seen.p + seen.n).toBeGreaterThan(seen.e * 0.35);
  });
});

describe('overloads and finished atoms', () => {
  /** Drop one thing on Mr. Zorn's head. */
  const feed = (sim: Sim, type: 'p' | 'n' | 'e', n = 1): void => {
    sim.started = true;
    sim.drops = [{ id: 900, type, n, x: sim.x + PLAYER.w / 2, y: sim.y, vy: 0 }];
    sim.step(STILL);
  };
  const kinds = (sim: Sim): string[] => sim.events.splice(0).map((e) => e.kind).filter((k) => ['built', 'over', 'cleared', 'late'].includes(k));
  const helium = { z: 2, a: 4, charge: 0 };

  it('overloads on one too many, and the pad clears the whole atom in time', () => {
    for (const at of [0, 230, 460]) {
      const sim = new Sim(STAGES[0]!, helium, 480, 270, seeded(1));
      sim.x = at;
      feed(sim, 'n');
      feed(sim, 'p', 5);
      expect([kinds(sim), sim.drops, sim.halt]).toEqual([['over'], [], null]);
      const pad = sim.overload!;
      expect(Math.abs(pad.x - at)).toBeGreaterThan(150);
      for (let i = 0; i < 60 * 1.5; i++) sim.step(STILL); // time to read the first one
      let t = 0;
      while (sim.overload && t++ < 600) sim.step({ ...STILL, dir: pad.x > sim.x + PLAYER.w / 2 ? 1 : -1 });
      expect([kinds(sim), sim.halt, sim.started, sim.counts]).toEqual([['cleared'], null, false, { p: 0, n: 0, e: 0 }]);
    }
  });

  it('leaves less time after the first overload of a stage', () => {
    const sim = new Sim(STAGES[0]!, helium, 480, 270, seeded(1));
    feed(sim, 'p', 5);
    const { total } = sim.overload!;
    sim.restart();
    feed(sim, 'p', 5);
    expect(total - sim.overload!.total).toBeCloseTo(1.1);
  });

  it('stops when the time runs out', () => {
    const sim = new Sim(STAGES[0]!, helium, 480, 270, seeded(1));
    feed(sim, 'p', 5);
    for (let i = 0; i < 60 * 8; i++) sim.step(STILL);
    expect([kinds(sim), sim.halt]).toEqual([['over', 'late'], 'late']);
    sim.restart();
    expect([sim.halt, sim.overload, sim.started]).toEqual([null, null, false]);
  });

  it('takes only one catch when two land together past the target', () => {
    const sim = new Sim(STAGES[0]!, { z: 1, a: 1, charge: 0 }, 480, 270, seeded(1));
    sim.started = true;
    sim.drops = [1, 2].map((id) => ({ id, type: 'n' as const, n: 1, x: sim.x + PLAYER.w / 2, y: sim.y, vy: 0 }));
    sim.step(STILL);
    expect([sim.counts.n, kinds(sim)]).toEqual([1, ['over']]);
  });

  it('lets a drop that would be too many pass right after a spark', () => {
    const sim = new Sim(STAGES[1]!, helium, 480, 270, seeded(1));
    sim.safe = 1;
    feed(sim, 'p', 5);
    expect([sim.counts.p, sim.overload]).toEqual([0, null]);
    feed(sim, 'p');
    expect(sim.counts.p).toBe(1);
  });

  it('stops as built on the last particle, whichever it is', () => {
    const sim = new Sim(STAGES[0]!, helium, 480, 270, seeded(1));
    for (const k of ['e', 'e', 'n', 'n', 'p'] as const) feed(sim, k);
    expect(kinds(sim)).toEqual([]);
    feed(sim, 'p');
    expect([sim.halt, kinds(sim)]).toEqual(['built', ['built']]);
  });

  it('lets a cation start with extra electrons, and only a catch counts as one too many', () => {
    const sim = new Sim(STAGES[2]!, { z: 12, a: 24, charge: 2 }, 480, 270, seeded(1));
    expect([sim.halt, sim.toss('e'), sim.halt]).toEqual([null, true, null]);
    feed(sim, 'e');
    expect([kinds(sim), sim.toss('e')]).toEqual([['over'], false]);
    sim.restart();
    expect([sim.counts.e, sim.toss('e'), sim.toss('e'), sim.halt, kinds(sim)]).toEqual([12, true, true, 'built', ['built']]);
  });
});

describe('a run', () => {
  const fresh = (): Run => new Run(STAGES[0]!, pickTargets(STAGES[0]!, seeded(1)));
  it('loses a heart for a miss and ends at none', () => {
    const run = fresh();
    run.miss();
    expect([run.hearts, run.misses, run.over]).toEqual([2, 1, false]);
    run.miss();
    run.miss();
    expect(run.over).toBe(true);
  });
  it('counts a cleared overload as a mistake but keeps the heart', () => {
    const run = fresh();
    run.slip();
    run.hit(100);
    expect([run.hearts, run.firstTry]).toEqual([3, 0]);
  });
  it('pays more for a target with no miss and keeps splits', () => {
    const run = fresh();
    const clean = run.hit(100);
    run.next();
    run.miss();
    const second = run.hit(200);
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
    expect(a.addXp(5000).unlocked.map((g) => g.id)).toEqual(['sky', 'mint', 'gold', 'rose', 'violet', 'ember', 'midnight']);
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
