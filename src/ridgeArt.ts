import { drawScenery } from './scenery.ts';
// Reaction Ridge on the canvas: snowy mountains in the morning, the gorge, the
// broken railway bridge with its stacks of planks, the cart and the rocks. One
// art pixel per arena pixel. The formulas on the signs are HTML, laid over them.

import { drawPad, drawPops, drawSurge, drawZorn, gremlin, sprite, type Ctx, type Look, type Pose } from './art.ts';
import { INK, blank, ditherSky, pixelDisc } from './backdrop.ts';
import { drawTextCentred } from './font.ts';
import { LOUIE_FOLLOW_GAP, drawLouie } from './louie.ts';
import type { RidgeSim } from './ridgeSim.ts';
import { FLOOR, PLAYER, seeded } from './sim.ts';

/** How far each layer can slide to either side, in pixels. */
const SLIDE = { peaks: 3, pines: 7 };
const MORNING = ['#3f7fc4', '#5b9ad6', '#7fb6e2', '#a9d0ea', '#d6e3e6', '#f6e3c4'];
const WOOD = { base: '#c98242', hi: '#f0b878', lo: '#8a4f26' };
const SIGN_H = 20;
/** Height of one plank in a stack, with its dark line. */
const PLANK = 6;

const deckY = (floor: number): number => floor - 125;
/** The far track, where the cart is seen on its way. */
const farY = (floor: number): number => deckY(floor) - 28;
/** The shelf the planks lie on, just over Mr. Zorn's head. */
const shelfY = (floor: number): number => floor - 62;
/** The middle of the signs. */
export const signY = (floor: number): number => deckY(floor) + 7 + SIGN_H / 2;

type Paint = (color: string, x: number, y: number, w: number, h: number) => void;
const painter = (g: Ctx): Paint => (color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

function sky(w: number, h: number): HTMLCanvasElement {
  const g = blank(w, h);
  const box = painter(g);
  const far = farY(h - FLOOR);
  ditherSky(g, w, h, far + 10, MORNING);
  pixelDisc(g, Math.round(w * 0.8), Math.max(20, Math.round(far * 0.45)), 11, '#fff3c0');
  const rng = seeded(8);
  for (let i = 0; i < 5; i++) {
    const [x, y, len] = [rng() * w, 6 + rng() * far * 0.5, 24 + rng() * 34];
    box('#dcecf6', x, y, len, 3);
    box('#ffffff', x + 5, y - 3, len * 0.55, 4);
  }
  return g.canvas;
}

/** Peaks with snow on top and shade on the right side. */
function peaks(w: number, h: number): HTMLCanvasElement {
  const g = blank(w + SLIDE.peaks * 2, h);
  const box = painter(g);
  const base = deckY(h - FLOOR) + 4;
  const far = farY(h - FLOOR);
  const rng = seeded(31);
  for (const [rows, tall, color, shade, snow] of [[5, 0.88, '#8aa6cf', '#7590bf', '#eef6ff'], [6, 0.6, '#5d7bb0', '#4c679b', '#d6e6f7']] as const) {
    for (let i = 0; i < rows; i++) {
      const cx = Math.round(((i + 0.2 + rng() * 0.6) / rows) * g.canvas.width);
      const high = Math.round(Math.min(110, far + 24) * tall * (0.75 + rng() * 0.35));
      const cap = Math.round(high * 0.34);
      for (let y = 0; y < high; y++) {
        const half = Math.round(y * 0.85);
        const top = base - high + y;
        box(color, cx - half, top, half * 2 + 1, 1);
        box(shade, cx + Math.round(Math.sin(y * 0.9) * 2), top, half, 1);
        if (y < cap + ((y * 7) % 5)) box(snow, cx - half, top, half + 1, 1);
        if (y < cap - 4) box('#b9cdea', cx + 1, top, half * 0.7, 1);
      }
    }
  }
  return g.canvas;
}

function pine(box: Paint, x: number, foot: number, tall: number, dark: boolean): void {
  for (let i = 0; i < tall; i++) {
    const half = Math.round(((i % 7) + 2 + i * 0.32) * 0.62);
    box(dark ? '#1f5a4c' : '#2c7a5c', x - half, foot - tall + i, half * 2 + 1, 1);
    if (half > 2) box(dark ? '#17463f' : '#1f5f4c', x + 1, foot - tall + i, half, 1);
  }
  box('#5a3a24', x, foot, 1, 3);
}

/** The far ridge with its track, then the gorge under the bridge. */
function gorge(w: number, h: number): HTMLCanvasElement {
  const W = w + SLIDE.pines * 2;
  const g = blank(W, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const [far, deck] = [farY(floor), deckY(floor)];
  const rng = seeded(17);
  for (let x = 4; x < W; x += 9 + Math.floor(rng() * 9)) pine(box, x, far + 3, 14 + rng() * 10, true);
  box('#3d7f5a', 0, far + 2, W, deck - far + 10);
  box('#57a06c', 0, far + 2, W, 2);
  for (let x = 0; x < W; x += 6) box('#6b4a30', x, far, 3, 2);
  box('#c9d2e6', 0, far - 1, W, 1);
  for (let x = 2; x < W; x += 13 + Math.floor(rng() * 12)) pine(box, x, deck + 6, 13 + rng() * 9, false);
  // The rock wall. Kept dark, so the planks and signs stand out in front of it.
  box('#33294f', 0, deck + 8, W, floor - deck);
  box('#5a4a78', 0, deck + 8, W, 2);
  for (let y = deck + 16; y < floor; y += 9) {
    let x = -rng() * 30;
    while (x < W) {
      const len = 16 + rng() * 34;
      box('#40345f', x, y, len, 1);
      box('#2a2142', x, y + 1, len, 1 + (rng() > 0.6 ? 1 : 0));
      x += len + 4 + rng() * 16;
    }
  }
  return g.canvas;
}

/** The cliffs at both ends that carry the railway, and the gorge floor. */
function ground(w: number, h: number): HTMLCanvasElement {
  const g = blank(w, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const deck = deckY(floor);
  const rng = seeded(4);
  for (let y = deck + 6; y < floor; y++) {
    const out = 7 + Math.round(Math.sin(y * 0.21) * 1.5 + (y - deck) * 0.03);
    for (const right of [false, true]) {
      box('#8a5a48', right ? w - out : 0, y, out, 1);
      box(INK, right ? w - out - 1 : out, y, 1, 1);
      if (rng() > 0.6) box('#a87358', right ? w - out + 1 : 1, y, 3, 1);
    }
  }
  box(INK, 0, floor, w, FLOOR);
  box('#a5d873', 0, floor + 1, w, 2);
  box('#5fa04c', 0, floor + 3, w, 3);
  box('#7a4f3a', 0, floor + 6, w, FLOOR - 6);
  for (let x = 0; x < w; x += 3) box('#5fa04c', x, floor + 6, 1, 1 + Math.floor(rng() * 3));
  for (let i = 0; i < w / 14; i++) {
    const [x, y] = [rng() * w, floor + 11 + rng() * 9];
    box('#5b3829', x, y, 6 + rng() * 6, 2);
    box('#9c6a4e', x, y - 1, 4 + rng() * 4, 1);
  }
  return g.canvas;
}

let layers: { key: string; sky: HTMLCanvasElement; peaks: HTMLCanvasElement; gorge: HTMLCanvasElement; ground: HTMLCanvasElement } | null = null;
export function drawRidge(ctx: Ctx, w: number, h: number, lean: number): void {
  const key = `${w}x${h}`;
  if (layers?.key !== key) layers = { key, sky: sky(w, h), peaks: peaks(w, h), gorge: gorge(w, h), ground: ground(w, h) };
  if (!drawScenery(ctx, 'ridge', w, h, lean, 0.29)) {
    ctx.drawImage(layers.sky, 0, 0);
    ctx.drawImage(layers.peaks, Math.round(-SLIDE.peaks - lean * 2 * SLIDE.peaks), 0);
    ctx.drawImage(layers.gorge, Math.round(-SLIDE.pines - lean * 2 * SLIDE.pines), 0);
  }
  ctx.drawImage(layers.ground, 0, 0);
}

// The bridge ----------------------------------------------------------------------

function board(box: Paint, x: number, y: number, w: number, h: number): void {
  box(INK, x, y, w, h);
  box(WOOD.base, x + 1, y + 1, w - 2, h - 2);
  box(WOOD.hi, x + 1, y + 1, w - 2, 1);
  box(WOOD.lo, x + w - 4, y + 2, 1, h - 3);
}

/** A stretch of railway: rail, ties and beam. */
function deck(box: Paint, from: number, to: number, y: number): void {
  box(INK, from, y - 2, to - from, 9);
  box('#e2e8f6', from, y - 1, to - from, 1);
  for (let x = Math.ceil(from / 7) * 7; x < to - 2; x += 7) box('#6b4a30', x, y, 4, 2);
  box(WOOD.base, from, y + 2, to - from, 4);
  box(WOOD.hi, from, y + 2, to - from, 1);
}

/** One pier: a post, a shelf with its stack of planks, a sign and a piece of railway. */
function pier(box: Paint, x: number, w: number, floor: number, planks: number, drop: number, near: boolean): void {
  const shelf = shelfY(floor);
  const top = deckY(floor);
  for (const dx of [-13, 9]) {
    box(INK, x + dx - 1, top + 5, 6, floor - top - 5);
    box('#7a5236', x + dx, top + 5, 4, floor - top - 5);
    box('#9c6e48', x + dx, top + 5, 1, floor - top - 5);
  }
  for (let i = 0; i < 20; i++) {
    box('#7a5236', x - 10 + i, floor - 48 + i * 2, 2, 2);
    box('#64422c', x + 9 - i, floor - 48 + i * 2, 2, 2);
  }
  board(box, x - 24, shelf, 48, 5);
  if (near) box('#ffcf3f', x - 23, shelf + 1, 46, 3); // the next plank goes here
  for (let i = 0; i < planks; i++) board(box, x - 21 + (i % 2), shelf - PLANK * (i + 1) + 1, 41, PLANK);
  deck(box, x - w / 2, x + w / 2, top + drop);
  const y = signY(floor) - SIGN_H / 2;
  box(INK, x - w / 2, y, w, SIGN_H);
  box(near ? '#ffcf3f' : '#c9b98a', x - w / 2 + 1, y + 1, w - 2, SIGN_H - 2);
  box('#f6ecd0', x - w / 2 + 2, y + 2, w - 4, SIGN_H - 4);
}

/** The supply cart. `x` is its middle and `y` the rail. */
function cart(ctx: Ctx, x: number, y: number, turn: number): void {
  const box = painter(ctx);
  const l = Math.round(x) - 19;
  box(INK, l, y - 21, 38, 17);
  box('#c23a48', l + 1, y - 20, 36, 15);
  box('#f07a80', l + 1, y - 20, 36, 2);
  box('#7c1f30', l + 1, y - 8, 36, 3);
  box('#ffe9a8', l + 5, y - 16, 28, 5);
  for (const [dx, color] of [[4, '#ffcf3f'], [14, '#7df0a8'], [24, '#8fd0ff']] as const) {
    box(INK, l + dx, y - 27, 10, 7);
    box(color, l + dx + 1, y - 26, 8, 6);
  }
  for (const cx of [l + 9, l + 28]) {
    pixelDisc(ctx, cx, y - 4, 4, INK);
    pixelDisc(ctx, cx, y - 4, 2, '#c9cdf0');
    box(INK, cx + (turn % 2 ? -2 : 0), y - 4 + (turn % 2 ? 0 : -2), 1, 1);
  }
}

/** The same cart far away. */
function farCart(box: Paint, x: number, y: number, time: number): void {
  const l = Math.round(x) - 9;
  box(INK, l, y - 10, 19, 9);
  box('#c23a48', l + 1, y - 9, 17, 6);
  box('#ffe9a8', l + 3, y - 7, 12, 2);
  box('#ffcf3f', l + 3, y - 12, 5, 3);
  box('#7df0a8', l + 10, y - 12, 5, 3);
  for (const dx of [3, 13]) box('#dfe5ff', l + dx, y - 3, 3, 2);
  for (let i = 0; i < 3; i++) box('#ffffff', l + 21 + i * 5, y - 11 - i * 2 - (Math.floor(time * 4 + i) % 2), 3, 2);
}

const rock = (): HTMLCanvasElement => sprite('rock', 14, 13, (set) => {
  for (let y = -6; y <= 6; y++) {
    for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x, y * 1.08) + (((x + 7) * 5 + (y + 7) * 3) % 4) * 0.22;
      if (d < 6.9) set(x + 6, y + 6, d > 5.5 ? INK : x + y < -3 ? '#d5cde0' : x + y > 3 ? '#6b5f80' : (x * 3 + y) % 7 === 0 ? '#837596' : '#a094b4');
    }
  }
});

export interface RidgeLook extends Look {
  /** How many of the piers are reactants. */
  left: number;
  /** How far each side has sagged after a wrong check, 0 to 1. */
  drop: { left: number; right: number };
  /** How far the cart is over the finished bridge, 0 to 1. */
  crossed: number;
}

export function drawRidgeArena(ctx: Ctx, sim: RidgeSim, look: RidgeLook): void {
  const { w, h, floorY } = sim;
  const box = painter(ctx);
  const me = Math.round(sim.x + PLAYER.w / 2);
  const rail = deckY(floorY);
  ctx.imageSmoothingEnabled = false;
  drawRidge(ctx, w, h, look.calm ? 0 : me / w - 0.5);

  // It comes down the far track from right to left, then waits at the left cliff.
  if (!look.cheer && sim.cart < 1) farCart(box, w - 14 - sim.cart * (w - 20), farY(floorY), sim.rolling ? look.time : 0);

  const ends = [sim.piers[0]!, sim.piers[sim.piers.length - 1]!] as const;
  if (look.cheer) deck(box, 0, w, rail);
  else {
    deck(box, 0, Math.min(10, ends[0].x - ends[0].w / 2 - 4), rail);
    deck(box, Math.max(w - 10, ends[1].x + ends[1].w / 2 + 4), w, rail);
  }
  sim.piers.forEach((p, i) => pier(box, p.x, p.w, floorY, sim.stacks[i]!, look.cheer ? 0 : Math.round((i < look.left ? look.drop.left : look.drop.right) * 5), !look.cheer && i === sim.near));
  if (look.cheer) cart(ctx, look.calm ? w / 2 : -20 + look.crossed * (w + 44), rail - 1, Math.floor(look.time * 10));
  else if (sim.cart >= 1) cart(ctx, 20, rail - 1, 0);

  const flap = Math.floor(look.time * 5) % 2;
  ctx.drawImage(gremlin(flap, sim.sinceDrop < 0.3), Math.round(sim.gremlinX - 24), Math.round(look.calm ? 0 : Math.sin(look.time * 4) * 2));

  const hop = look.cheer && !look.calm ? Math.abs(Math.sin(look.time * 9)) * 7 : 0;
  drawLouie(ctx, look.louie.x, floorY + 1 - hop, look.louie.facing, look.cheer ? 'bark' : look.louie.pose(look.time));
  for (const r of sim.rocks) ctx.drawImage(rock(), Math.round(r.x - 6), Math.round(r.y - 6));

  if (sim.judge.overload) drawPad(ctx, sim.judge.overload.x, floorY, look.time);
  const pose: Pose = look.cheer ? 'thumb'
    : sim.hurt > 0 ? 'hit'
    : sim.laying > 0 ? 'rise'
    : sim.running ? (`run${Math.floor(sim.ticks / 6) % 4}` as Pose)
    : Math.floor(look.time * 1.6) % 2 ? 'idle1' : 'idle0';
  // A short hop as the plank goes up.
  const lift = sim.laying > 0 && !look.calm ? 4 : 0;
  ctx.globalAlpha = sim.safe > 0 && sim.hurt === 0 ? 0.6 : 1;
  drawZorn(ctx, me, floorY - lift, sim.facing, pose, look.coat, look.goggles);
  ctx.globalAlpha = 1;
  if (sim.judge.overload) drawSurge(ctx, me, floorY, w, sim.judge.overload, look.time);
  drawPops(ctx, look, w);
}

/** The picture on the menu. */
export function drawRidgeScene(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void {
  ctx.imageSmoothingEnabled = false;
  const box = painter(ctx);
  // The menu picture is low, so the bridge stands closer to the ground here.
  const floor = h - FLOOR;
  const rail = Math.round(floor * 0.5);
  const half = w < 240 ? w : w * 0.5; // the words cover the right half on wide screens
  const tall = Math.max(h, 230);
  ctx.save();
  ctx.translate(0, rail - deckY(tall - FLOOR));
  drawRidge(ctx, w, tall, 0);
  ctx.restore();
  ctx.drawImage(ground(w, h), 0, floor, w, FLOOR, 0, floor, w, FLOOR);
  const [a, b] = [Math.round(half * 0.44), Math.round(half * 0.8)];
  deck(box, 0, a + 22, rail);
  deck(box, b - 20, w, rail);
  for (const [x, n, text] of [[a, 2, '2H'], [b, 1, 'O']] as const) {
    for (const dx of [-13, 9]) {
      box(INK, x + dx - 1, rail + 7, 6, floor - rail - 7);
      box('#7a5236', x + dx, rail + 7, 4, floor - rail - 7);
    }
    for (let i = 0; i < n; i++) board(box, x - 21 + i, floor - 8 - PLANK * i, 41, PLANK);
    box(INK, x - 17, rail + 9, 34, 17);
    box('#f6ecd0', x - 16, rail + 10, 32, 15);
    drawTextCentred(ctx, text, x - 2, rail + 14, INK);
    drawTextCentred(ctx, '2', x + (n > 1 ? 7 : 5), rail + 17, INK);
  }
  cart(ctx, half * 0.38, rail - 1, 0);
  ctx.drawImage(gremlin(0, true), Math.round(half * 0.66 - 24), 0);
  drawZorn(ctx, half * 0.13, floor + 2, 1, 'thumb', look.coat, look.goggles);
  drawLouie(ctx, half * 0.13 + LOUIE_FOLLOW_GAP, floor + 3, 1, 'bark');
}
