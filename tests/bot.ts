// A scripted player for the arena: goes under drops it needs, steps away from
// ones it does not, jumps sparks (or runs into them when it has electrons to
// lose), and puts back what it caught by accident.

import { solve, type Particle, type Target } from '../src/chem.ts';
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
