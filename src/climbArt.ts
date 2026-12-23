// The orbital climb on the canvas: the city, one box for each orbital with its
// arrows, and Mr. Zorn on top of them. The names of the sublevels are HTML.

import { drawPops, drawZorn, gremlin, type Ctx, type Look, type Pose } from './art.ts';
import { INK } from './backdrop.ts';
import { BOX_H, type ClimbSim } from './climbSim.ts';
import type { Sub } from './electrons.ts';
import { KIND, arrow, ball, drawCity, drawStreet, painter } from './heightsArt.ts';
import { drawLouie } from './louie.ts';
import { PLAYER } from './sim.ts';

const GOLD = '#ffcf3f';
const RED = '#ff5a5f';

/** Where the name of each sublevel goes: in the gap between the s orbitals and the others. */
export function subLabels(sim: ClimbSim): { sub: Sub; x: number; y: number }[] {
  return sim.ledges.filter((l, i) => sim.ledges[i - 1]?.sub !== l.sub).map((l) => ({ sub: l.sub, x: l.x + (l.w / 2 + 10) * (l.sub[1] === 's' ? 1 : -1), y: l.y + BOX_H / 2 }));
}

/** Where the energy arrow stands. */
export const AXIS_X = 9;

export function drawClimb(ctx: Ctx, sim: ClimbSim, look: Look): void {
  const { w, h, floorY } = sim;
  const box = painter(ctx);
  const me = Math.round(sim.x + PLAYER.w / 2);
  ctx.imageSmoothingEnabled = false;
  drawCity(ctx, w, h, look.calm ? 0 : me / w - 0.5);
  drawStreet(ctx, h);

  // Higher is more energy.
  const top = Math.min(...sim.ledges.map((l) => l.y));
  box(INK, AXIS_X - 2, top + 1, 4, floorY - top - 1);
  box('#ffe9a8', AXIS_X - 1, top + 2, 2, floorY - top - 2);
  for (let i = 0; i < 5; i++) box('#ffe9a8', AXIS_X - 1 - i, top + i, 2 + i * 2, 1);

  const flap = Math.floor(look.time * 5) % 2;
  ctx.drawImage(gremlin(flap, sim.sinceDrop < 0.6), Math.round(sim.gremlinX - 24), Math.round(look.calm ? 0 : Math.sin(look.time * 4) * 2) - 3);

  const { dropping } = sim;
  sim.ledges.forEach((l, i) => {
    const left = l.x - l.w / 2;
    const [lit, trim] = KIND[l.sub[1]!]!;
    const n = sim.slots[i]!;
    const bad = dropping?.slot === i && dropping.hang > 0;
    const here = !look.cheer && sim.on === i;
    box(INK, left, l.y, l.w, BOX_H);
    box(bad ? RED : n ? lit : '#1d1638', left + 1, l.y + 4, l.w - 2, BOX_H - 5);
    // The top is what he stands on.
    box(bad ? RED : here ? GOLD : trim, left + 1, l.y + 1, l.w - 2, 3);
    if (here) {
      box(GOLD, left + 1, l.y + 4, 1, BOX_H - 5);
      box(GOLD, left + l.w - 2, l.y + 4, 1, BOX_H - 5);
      box(GOLD, left + 1, l.y + BOX_H - 2, l.w - 2, 1);
    }
    const y = l.y + 4 + Math.floor((BOX_H - 5) / 2);
    if (n > 0) arrow(box, l.x - 8, y, 15, true, '#ffffff');
    if (n > 1) arrow(box, l.x + 6, y, 15, false, '#ffffff');
    if (bad) arrow(box, l.x + (n ? 6 : -8), y, 15, dropping.spin === 'up', '#ffffff');
  });
  if (dropping && dropping.hang <= 0) arrow(box, Math.round(dropping.x), Math.round(dropping.y), 15, dropping.spin === 'up', RED);

  const hop = look.cheer && !look.calm ? Math.abs(Math.sin(look.time * 9)) * 7 : 0;
  drawLouie(ctx, look.louie.x, floorY + 1 - hop, look.louie.facing, look.cheer ? 'bark' : look.louie.pose(look.time));
  const pose: Pose = look.cheer ? 'thumb'
    : sim.on === null ? (sim.vy < 0 ? 'rise' : 'fall')
    : sim.running ? (`run${Math.floor(sim.ticks / 6) % 4}` as Pose)
    : Math.floor(look.time * 1.6) % 2 ? 'idle1' : 'idle0';
  const foot = Math.round(sim.y + PLAYER.h);
  drawZorn(ctx, me, foot, sim.facing, pose, look.coat, look.goggles);
  // The next electron, at his side
  if (!look.cheer && sim.left > 0) ctx.drawImage(ball(), me + sim.facing * 14 - 4, foot - 34);
  drawPops(ctx, look, w);
}
