// Mole Miner on the canvas, for any topic: the tunnels with their signs, the cart
// on its ledge, the rocks and the players. The world passes in what is behind
// them. One art pixel per arena pixel. The words on the signs are HTML.

import { drawPad, drawPops, drawSurge, drawZorn, gremlin, sprite, type Ctx, type Look, type Pose } from './art.ts';
import { INK, pixelDisc } from './backdrop.ts';
import { drawLouie } from './louie.ts';
import type { MinerSim } from './minerSim.ts';
import { PLAYER } from './sim.ts';

/** Height of a tunnel mouth, and of the sign over it. */
const MOUTH_H = 64;
export const SIGN_H = 46;
/** One color for each tunnel: its lamp, and what comes out of it. */
export const GEMS = ['#ffcf3f', '#7df0a8', '#8fd0ff', '#ff9ad0'];
const WOOD = { base: '#a8693a', hi: '#dba060', lo: '#6b3f22' };

export const signY = (floor: number): number => floor - MOUTH_H - 4 - SIGN_H / 2;
/** The rail the cart stands on. */
export const railY = (floor: number): number => floor - MOUTH_H - SIGN_H - 12;

type Paint = (color: string, x: number, y: number, w: number, h: number) => void;
const painter = (g: Ctx): Paint => (color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

export interface MinerLook extends Look {
  /** How far a finished cart has rolled away, 0 to 1. */
  rolled: number;
  /** How far the cart has tipped after a wrong check, 0 to 1. */
  tip: number;
}

/** The mouth of a tunnel, `half` wide to each side of `x`. */
export function drawMouth(ctx: Ctx, x: number, half: number, floor: number, gem: string, near: boolean, tall = MOUTH_H): void {
  const box = painter(ctx);
  const top = floor - tall;
  for (let y = 0; y < tall; y++) {
    const cut = y < 10 ? Math.round((10 - y) ** 2 / 9) : 0;
    box(INK, x - half + cut, top + y, (half - cut) * 2, 1);
    if (y > 5) box('#0b0a18', x - half + cut + 7, top + y, (half - cut - 7) * 2, 1);
  }
  // A glint of what is inside.
  for (const [dx, dy] of [[-9, 26], [7, 20], [1, 40], [-4, 12]] as const) {
    box(gem, x + dx, floor - dy, 3, 3);
    box('#ffffff', x + dx, floor - dy, 1, 1);
  }
  for (const side of [-half, half - 6]) {
    box(INK, x + side - 1, top + 2, 8, tall - 2);
    box(WOOD.base, x + side, top + 3, 6, tall - 3);
    box(WOOD.hi, x + side, top + 3, 2, tall - 3);
  }
  box(INK, x - half - 3, top - 1, half * 2 + 6, 8);
  box(near ? '#ffcf3f' : WOOD.base, x - half - 2, top, half * 2 + 4, 6);
  box(near ? '#fff3c0' : WOOD.hi, x - half - 2, top, half * 2 + 4, 1);
  box(INK, x - 4, top + 6, 8, 7);
  box(gem, x - 3, top + 7, 6, 5);
}

const CART = { w: 52, h: 38 };
/** The ore cart. `load` holds the color of each piece in it. */
function cartArt(load: readonly string[]): HTMLCanvasElement {
  return sprite(`mine-cart${load.join()}`, CART.w, CART.h, (_, g) => {
    const box = painter(g);
    load.forEach((color, i) => {
      const row = Math.floor(i / 6);
      const x = 5 + (i % 6) * 7 + row * 2;
      const y = 13 - row * 6;
      box(INK, x, y - 1, 8, 9);
      box(color, x + 1, y, 6, 7);
      box('#ffffff', x + 2, y + 1, 2, 2);
    });
    for (let y = 0; y < 14; y++) {
      const cut = Math.floor(y / 4);
      box(INK, cut, 17 + y, CART.w - cut * 2, 1);
      box(y < 3 ? '#c9cdf0' : y > 10 ? '#474c78' : '#7f86b8', cut + 1, 17 + y, CART.w - 2 - cut * 2, 1);
    }
    for (const x of [8, 25, 42]) box('#dfe5ff', x, 24, 2, 2);
    for (const cx of [13, 38]) {
      pixelDisc(g, cx, 33, 4, INK);
      pixelDisc(g, cx, 33, 2, '#c9cdf0');
    }
  });
}

/** The cart with its middle at `x` and its wheels on `y`. A tipped cart leans one column at a time, so its pixels stay square. */
export function drawCart(ctx: Ctx, x: number, y: number, load: readonly string[], tip = 0): void {
  const art = cartArt(load);
  const left = Math.round(x - CART.w / 2);
  if (tip === 0) return ctx.drawImage(art, left, Math.round(y - CART.h));
  for (let i = 0; i < CART.w; i++) ctx.drawImage(art, i, 0, 1, CART.h, left + i, Math.round(y - CART.h + (i - CART.w) * 0.22 * tip), 1, CART.h);
}

/** A ledge with a rail on it. */
export function drawRail(ctx: Ctx, w: number, y: number): void {
  const box = painter(ctx);
  box(INK, 0, y - 1, w, 8);
  box('#dfe5ff', 0, y, w, 1);
  for (let x = 3; x < w; x += 9) box(WOOD.lo, x, y + 1, 5, 2);
  box(WOOD.base, 0, y + 3, w, 3);
}

const rock = (): HTMLCanvasElement => sprite('mine-rock', 14, 13, (set) => {
  for (let y = -6; y <= 6; y++) {
    for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x, y * 1.08) + (((x + 7) * 5 + (y + 7) * 3) % 4) * 0.22;
      if (d < 6.9) set(x + 6, y + 6, d > 5.5 ? INK : x + y < -3 ? '#e6dcc8' : x + y > 3 ? '#8a7560' : '#bda68a');
    }
  }
});

export type Backdrop = (ctx: Ctx, w: number, h: number, lean: number) => void;

export function drawMiner(ctx: Ctx, sim: MinerSim, look: MinerLook, backdrop: Backdrop): void {
  const { w, h, floorY } = sim;
  const box = painter(ctx);
  const me = Math.round(sim.x + PLAYER.w / 2);
  ctx.imageSmoothingEnabled = false;
  backdrop(ctx, w, h, look.calm ? 0 : me / w - 0.5);

  const rail = railY(floorY);
  drawRail(ctx, w, rail);
  const home = w * 0.36;
  const at = look.cheer ? (look.calm ? home : home + look.rolled ** 2 * (w - home + 40)) : home;
  drawCart(ctx, at, rail, sim.picks.map((p) => GEMS[p]!), look.tip);

  sim.tunnels.forEach((t, i) => {
    const near = !look.cheer && i === sim.near;
    drawMouth(ctx, t.x, Math.min(34, t.w / 2 - 3), floorY, GEMS[i]!, near);
    const y = signY(floorY) - SIGN_H / 2;
    const l = t.x - t.w / 2;
    box(INK, l, y, t.w, SIGN_H);
    box(near ? '#ffcf3f' : '#b98a4c', l + 1, y + 1, t.w - 2, SIGN_H - 2);
    box('#f6ecd0', l + 3, y + 3, t.w - 6, SIGN_H - 6);
  });

  const flap = Math.floor(look.time * 5) % 2;
  ctx.drawImage(gremlin(flap, sim.sinceDrop < 0.3), Math.round(sim.gremlinX - 24), Math.round(look.calm ? 0 : Math.sin(look.time * 4) * 2));

  const hop = look.cheer && !look.calm ? Math.abs(Math.sin(look.time * 9)) * 7 : 0;
  drawLouie(ctx, look.louie.x, floorY + 1 - hop, look.louie.facing, look.cheer ? 'bark' : look.louie.pose(look.time));
  for (const r of sim.rocks) ctx.drawImage(rock(), Math.round(r.x - 6), Math.round(r.y - 6));

  if (sim.judge.overload) drawPad(ctx, sim.judge.overload.x, floorY, look.time);
  const pose: Pose = look.cheer ? 'thumb'
    : sim.hurt > 0 ? 'hit'
    : sim.digging > 0 ? 'rise'
    : sim.running ? (`run${Math.floor(sim.ticks / 6) % 4}` as Pose)
    : Math.floor(look.time * 1.6) % 2 ? 'idle1' : 'idle0';
  ctx.globalAlpha = sim.safe > 0 && sim.hurt === 0 ? 0.6 : 1;
  drawZorn(ctx, me, floorY - (sim.digging > 0 && !look.calm ? 4 : 0), sim.facing, pose, look.coat, look.goggles);
  ctx.globalAlpha = 1;
  if (sim.judge.overload) drawSurge(ctx, me, floorY, w, sim.judge.overload, look.time);
  drawPops(ctx, look, w);
}
