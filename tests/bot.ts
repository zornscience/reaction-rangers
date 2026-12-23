// A scripted player for the arena: goes under drops it needs, steps away from
// ones it does not, and jumps sparks (or runs into them when it has electrons
// to lose).

export { solution } from '../src/heightsSim.ts';
export { solve } from '../src/chem.ts';
import { solve, type Particle, type Target } from '../src/chem.ts';
import type { Target as HeightsTarget } from '../src/electrons.ts';
import type { Equation } from '../src/equations.ts';
import type { ForestSim } from '../src/forestSim.ts';
import type { HarborSim, Token } from '../src/harborSim.ts';
import { solution, type HeightsSim } from '../src/heightsSim.ts';
import type { ClimbSim } from '../src/climbSim.ts';
import type { Spin } from '../src/electrons.ts';
import { ratio, type Compound, type Ion } from '../src/ionic.ts';
import type { MinerSim } from '../src/minerSim.ts';
import { answerFor, type ForestTarget } from '../src/molecules.ts';
import type { RidgeSim } from '../src/ridgeSim.ts';
import type { Tray } from '../src/sorter.ts';
import type { SorterSim } from '../src/sorterSim.ts';
import { PLAYER, dropRadius, type Sim, type SimInput } from '../src/sim.ts';

export function botInput(sim: Sim, target: Target): SimInput {
  const goal = solve(target);
  const me = sim.x + PLAYER.w / 2;
  if (sim.overload) return { dir: sim.overload.x > me ? 1 : -1, jumpHeld: false, jumpPressed: false };
  const short = (k: Particle): number => goal[k] - sim.counts[k];
  const wantSpark = sim.locked && short('e') < 0;
  const spark = sim.sparks.find((s) => s.dir !== 0 && Math.sign(me - s.x) === s.dir && Math.abs(s.x - me) < 34);
  const hop = !wantSpark && spark !== undefined && sim.onFloor;
  let goTo: number | null = null;
  if (wantSpark && sim.sparks.length > 0) goTo = sim.sparks[0]!.x;
  else {
    const good = sim.drops
      .filter((d) => d.bounced === undefined && d.n <= short(d.type))
      .filter((d) => Math.abs(d.x - me) / PLAYER.speed < (sim.floorY - d.y) / d.vy)
      .sort((a, b) => b.y - a.y)[0];
    if (good) goTo = good.x;
  }
  // One particle too many stops the game, so it never walks into, or waits under, a drop it cannot use.
  const bad = sim.drops.filter((d) => d.bounced === undefined && d.n > short(d.type) && !(sim.locked && d.type !== 'e'));
  const top = sim.floorY - PLAYER.h;
  /** Seconds until this move meets one, up to a second. */
  const clear = (dir: number, up = !sim.onFloor): number => {
    for (let t = 0; t < 1; t += 0.03) {
      const x = Math.max(PLAYER.w / 2, Math.min(sim.w - PLAYER.w / 2, me + dir * PLAYER.speed * t));
      const hit = bad.some((d) => {
        const y = d.y + d.vy * t;
        return y < sim.floorY && y > top - 18 - (up ? 62 : 0) && Math.abs(d.x - x) < PLAYER.w / 2 + dropRadius(d) + 4;
      });
      if (hit) return t;
    }
    return 1;
  };
  const want = goTo === null ? 0 : goTo > me + 3 ? 1 : goTo < me - 3 ? -1 : 0;
  let dir: -1 | 0 | 1 = want;
  if (clear(want) < 0.8) for (const d of [0, 1, -1] as const) if (clear(d) > clear(dir)) dir = d;
  const jump = hop && clear(dir, true) >= 0.8; // or it lets the spark hit
  if (!sim.started) dir = 1;
  return { dir, jumpHeld: jump || sim.vy < 0, jumpPressed: jump };
}

/** One too many: run for the pad. In a browser a press can land late, so even a careful player slips. */
const toPad = (sim: { judge: { overload: { x: number } | null } }, me: number): SimInput | null =>
  (sim.judge.overload ? { dir: sim.judge.overload.x > me ? 1 : -1, jumpHeld: false, jumpPressed: false } : null);

/** A scripted player for the dock. It never aims at a wrong ion. */
export function harborInput(sim: HarborSim, target: Compound): SimInput {
  const need = ratio(target);
  const me = sim.x + PLAYER.w / 2;
  const run = toPad(sim, me);
  if (run) return run;
  const go = (dir: -1 | 0 | 1, shoot = false): SimInput => ({ dir, jumpHeld: shoot, jumpPressed: shoot });
  if (!sim.started) return go(me < sim.w / 2 ? 1 : -1);
  const danger = sim.sparks.find((s) => Math.abs(s.x - me) < 24 && s.y > sim.floorY - PLAYER.h - 70);
  if (danger) return go(me < 40 ? 1 : me > sim.w - 40 ? -1 : danger.x > me ? -1 : 1);
  const short = (i: Ion): boolean => (sim.cargo[i.charge > 0 ? 'cation' : 'anion']?.n ?? 0) < need[i.charge > 0 ? 'cation' : 'anion'];
  const wanted = sim.tokens.filter((t) => (t.ion.id === target.cation.id || t.ion.id === target.anion.id) && short(t.ion) && t.x > 12 && t.x < sim.w - 12);
  const from = sim.floorY - PLAYER.h - 8;
  const at = (t: Token): number => t.x + ((t.lane === 0 ? sim.drift : -sim.drift) * (from - sim.laneY(t.lane))) / 430;
  const clear = (t: Token): boolean => t.lane === 1 || !sim.tokens.some((k) => k.lane === 1 && Math.abs(at(k) - me) < k.w / 2 + 6);
  const best = wanted.sort((a, b) => Math.abs(at(a) - me) - Math.abs(at(b) - me))[0];
  if (!best) return go(0);
  const gap = at(best) - me;
  if (Math.abs(gap) < best.w / 2 - 6 && clear(best) && !sim.shot) return go(0, true);
  return go(gap > 4 ? 1 : gap < -4 ? -1 : 0);
}

/** A scripted player for the gorge. It lays only planks the answer needs. */
export function ridgeInput(sim: RidgeSim, eq: Equation): SimInput {
  const me = sim.x + PLAYER.w / 2;
  const run = toPad(sim, me);
  if (run) return run;
  const go = (dir: -1 | 0 | 1, lay = false): SimInput => ({ dir, jumpHeld: lay, jumpPressed: lay });
  const danger = sim.rocks.find((r) => Math.abs(r.x - me) < 24 && r.y > sim.floorY - PLAYER.h - 70);
  if (danger) return go(me < 40 ? 1 : me > sim.w - 40 ? -1 : danger.x > me ? -1 : 1);
  const short = sim.piers.map((p, i) => ({ p, i })).filter(({ i }) => sim.stacks[i]! < eq.answer[i]!);
  const best = short.sort((a, b) => Math.abs(a.p.x - me) - Math.abs(b.p.x - me))[0];
  if (!best) return go(0);
  const gap = best.p.x - me;
  if (Math.abs(gap) < 9 && sim.near === best.i) return go(0, sim.laying === 0);
  return go(gap > 0 ? 1 : -1);
}

/** Where the first pick is that the goal does not need, or -1. */
export function minerExtra(picks: readonly number[], goal: readonly number[]): number {
  const left = [...goal];
  return picks.findIndex((p) => {
    const at = left.indexOf(p);
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
}

/** A scripted player for Mole Miner. `goal` is the tunnels a right cart comes from. */
export function minerInput(sim: MinerSim, goal: readonly number[]): SimInput {
  const me = sim.x + PLAYER.w / 2;
  const run = toPad(sim, me);
  if (run) return run;
  const go = (dir: -1 | 0 | 1, dig = false): SimInput => ({ dir, jumpHeld: dig, jumpPressed: dig });
  const danger = sim.rocks.find((r) => Math.abs(r.x - me) < 24 && r.y > sim.floorY - PLAYER.h - 70);
  if (danger) return go(me < 40 ? 1 : me > sim.w - 40 ? -1 : danger.x > me ? -1 : 1);
  const need = (i: number): number => goal.filter((g) => g === i).length - sim.counts[i]!;
  const best = sim.tunnels.map((t, i) => ({ t, i })).filter(({ i }) => need(i) > 0).sort((a, b) => Math.abs(a.t.x - me) - Math.abs(b.t.x - me))[0];
  if (!best) return go(0);
  const gap = best.t.x - me;
  if (Math.abs(gap) < 9 && sim.near === best.i) return go(0, sim.digging === 0);
  return go(gap > 0 ? 1 : -1);
}

/** A scripted player for any world with Reaction Sorter. It sends each card to its own gate. */
export function sorterInput(sim: SorterSim, tray: Tray): SimInput {
  const me = sim.x + PLAYER.w / 2;
  const go = (dir: -1 | 0 | 1, send = false): SimInput => ({ dir, jumpHeld: send, jumpPressed: send });
  const danger = sim.sparks.find((s) => Math.abs(s.x - me) < 24 && s.y > sim.floorY - PLAYER.h - 70);
  if (danger) return go(me < 40 ? 1 : me > sim.w - 40 ? -1 : danger.x > me ? -1 : 1);
  if (sim.current === null) return go(0);
  const goal = tray.gates.indexOf(tray.cards[sim.current]!.gate);
  const gap = sim.gates[goal]!.x - me;
  if (Math.abs(gap) < 16 && sim.near === goal) return go(0, !sim.sending);
  return go(gap > 0 ? 1 : -1);
}

/** A scripted player for the climb. `put` is the arrow to place where he stands. */
export function climbInput(sim: ClimbSim): SimInput & { put: Spin | null } {
  const me = sim.x + PLAYER.w / 2;
  const go = (dir: -1 | 0 | 1, jump = false, put: Spin | null = null): SimInput & { put: Spin | null } => ({ dir, jumpHeld: jump, jumpPressed: jump, put });
  const { slot, spin } = sim.next;
  const { on, ledges } = sim;
  if (on === slot) return go(0, false, spin);
  const goal = ledges[slot]!;
  const foot = sim.y + PLAYER.h;
  const to = (x: number): -1 | 0 | 1 => (x - me > 4 ? 1 : x - me < -4 ? -1 : 0);
  if (typeof on === 'number' && ledges[on]!.y === goal.y) return go(to(goal.x));
  // Up one row at a time, by the box nearest to him. From too high he walks off the end.
  const up = ledges.filter((l) => l.y < foot - 1 && l.y >= goal.y);
  if (on !== null && goal.y > foot) return go(goal.x > me ? 1 : -1);
  const row = up.length ? Math.max(...up.map((l) => l.y)) : goal.y;
  const next = row === goal.y ? goal : up.filter((l) => l.y === row).sort((a, b) => Math.abs(a.x - me) - Math.abs(b.x - me))[0]!;
  if (on === null) return go(to(next.x));
  const dir = to(next.x);
  return on === 'street' && dir ? go(dir) : go(dir, true);
}

export function heightsInput(sim: HeightsSim, t: HeightsTarget): SimInput {
  const me = sim.x + PLAYER.w / 2;
  const go = (dir: -1 | 0 | 1, press = false): SimInput => ({ dir, jumpHeld: press, jumpPressed: press });
  const danger = sim.bolts.find((b) => Math.abs(b.x - me) < 24 && b.y > sim.floorY - PLAYER.h - 70);
  if (danger) return go(me < 40 ? 1 : me > sim.w - 40 ? -1 : danger.x > me ? -1 : 1);
  let to: number;
  if (sim.mode === 'trends') {
    const wrong = sim.order.findIndex((s, i) => s !== t.atoms[i]);
    if (wrong < 0) return go(0, sim.held !== null);
    // Pick up the first atom that is out of place and swap it into its own.
    to = sim.held === null ? wrong : t.atoms.indexOf(sim.order[sim.held]!);
  } else {
    const goal = solution(sim, t);
    // A pair waits until every place beside it has one.
    const early = (i: number): boolean => sim.mode === 'valence' && sim.slots[i] === 1 && sim.slots.includes(0);
    const short = goal.flatMap((n, i) => (sim.slots[i]! < n && !early(i) ? [i] : []));
    if (!short.length) return go(0);
    to = short.sort((a, b) => Math.abs(sim.stations[a]!.x - me) - Math.abs(sim.stations[b]!.x - me))[0]!;
  }
  const gap = sim.stations[to]!.x - me;
  if (Math.abs(gap) >= 8 || sim.near !== to) return go(gap > 0 ? 1 : -1);
  return go(0, sim.sending === 0);
}

/** A scripted player for the clearing. It places only what the answer needs. */
export function forestInput(sim: ForestSim, target: ForestTarget): SimInput {
  const me = sim.x + PLAYER.w / 2;
  const run = toPad(sim, me);
  if (run) return run;
  const go = (dir: -1 | 0 | 1, put = false): SimInput => ({ dir, jumpHeld: put, jumpPressed: put });
  const danger = sim.burrs.find((b) => Math.abs(b.x - me) < 24 && b.y > sim.floorY - PLAYER.h - 70);
  if (danger) return go(me < 40 ? 1 : me > sim.w - 40 ? -1 : danger.x > me ? -1 : 1);
  const goal = answerFor(target);
  const open = sim.stumps.map((x, i) => ({ x, i })).filter(({ i }) => sim.vals[i] !== goal[i]);
  const best = open.sort((a, b) => Math.abs(a.x - me) - Math.abs(b.x - me))[0];
  if (!best) return go(0);
  const gap = best.x - me;
  if (Math.abs(gap) < 9 && sim.near === best.i) return go(0, sim.placing === 0);
  return go(gap > 0 ? 1 : -1);
}
