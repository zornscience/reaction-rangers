// A scripted player for the arena: goes under drops it needs, steps away from
// ones it does not, jumps sparks (or runs into them when it has electrons to
// lose), and puts back what it caught by accident.

import { solve, type Particle, type Target } from '../src/chem.ts';
import type { Equation } from '../src/equations.ts';
import type { HarborSim, Token } from '../src/harborSim.ts';
import { ratio, type Compound, type Ion } from '../src/ionic.ts';
import type { MinerSim } from '../src/minerSim.ts';
import type { RidgeSim } from '../src/ridgeSim.ts';
import type { Tray } from '../src/sorter.ts';
import type { SorterSim } from '../src/sorterSim.ts';
import { PLAYER, type Sim, type SimInput } from '../src/sim.ts';

export function botInput(sim: Sim, target: Target): SimInput {
  const goal = solve(target);
  const me = sim.x + PLAYER.w / 2;
  const short = (k: Particle): number => goal[k] - sim.counts[k];
  for (const k of ['p', 'n', 'e'] as const) {
    // Putting electrons back is always allowed, but in the ion stage the bot uses sparks.
    while (short(k) < 0 && !(sim.locked && k === 'e') && sim.toss(k));
  }
  const wantSpark = sim.locked && short('e') < 0;
  const spark = sim.sparks.find((s) => s.dir !== 0 && Math.sign(me - s.x) === s.dir && Math.abs(s.x - me) < 34);
  const jump = !wantSpark && spark !== undefined && sim.onFloor;
  let goTo: number | null = null;
  if (wantSpark && sim.sparks.length > 0) goTo = sim.sparks[0]!.x;
  else {
    const good = sim.drops
      .filter((d) => d.bounced === undefined && d.n <= short(d.type))
      .filter((d) => Math.abs(d.x - me) / PLAYER.speed < (sim.floorY - d.y) / d.vy)
      .sort((a, b) => b.y - a.y)[0];
    if (good) goTo = good.x;
  }
  const bad = sim.drops.find((d) => d.n > short(d.type) && d.y > sim.floorY - PLAYER.h - 40 && Math.abs(d.x - me) < 26);
  let dir: -1 | 0 | 1 = goTo === null ? 0 : goTo > me + 3 ? 1 : goTo < me - 3 ? -1 : 0;
  if (bad && !(goTo !== null && Math.abs(goTo - me) < 8)) dir = bad.x > me ? -1 : 1;
  if (!sim.started) dir = 1;
  return { dir, jumpHeld: jump || sim.vy < 0, jumpPressed: jump };
}

/** A scripted player for the dock. It never hooks a wrong ion, so a wrong launch in a test is the game's fault. */
export function harborInput(sim: HarborSim, target: Compound): SimInput {
  const need = ratio(target);
  const me = sim.x + PLAYER.w / 2;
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
