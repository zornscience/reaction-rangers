import { drawScenery } from './scenery.ts';
// The crystal caves behind Mole Mines, and the picture on the menu.

import { drawZorn, gremlin, type Ctx, type Look } from './art.ts';
import { INK, blank, ditherSky } from './backdrop.ts';
import { LOUIE_FOLLOW_GAP, drawLouie } from './louie.ts';
import { GEMS, drawCart, drawMouth, drawRail } from './minerArt.ts';
import { FLOOR, seeded } from './sim.ts';

/** How far each layer can slide to either side, in pixels. */
const SLIDE = { far: 3, near: 7 };

type Paint = (color: string, x: number, y: number, w: number, h: number) => void;
const painter = (g: Ctx): Paint => (color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** A pointed crystal. It grows up from `y`, or hangs down when `dir` is 1. */
function crystal(box: Paint, x: number, y: number, tall: number, half: number, dir: 1 | -1, [lit, mid, dark]: readonly [string, string, string]): void {
  for (let i = 0; i < tall; i++) {
    const r = Math.max(0, Math.min(half, Math.round((tall - i) * 0.45)));
    const row = y + dir * i;
    box(INK, x - r - 1, row, r * 2 + 3, 1);
    box(mid, x - r, row, r * 2 + 1, 1);
    box(lit, x - r, row, Math.ceil(r * 0.7), 1);
    box(dark, x + Math.ceil(r * 0.4), row, r - Math.ceil(r * 0.4) + 1, 1);
  }
}

const FAR = [['#5c5fa8', '#474a8c', '#383a74'], ['#5a7fae', '#456592', '#365078']] as const;
const NEAR = [['#c9fff0', '#4fd0c0', '#26808e'], ['#f3c9ff', '#b46ae0', '#6d3aa0'], ['#cfe6ff', '#5a9cf0', '#2f5cb0']] as const;

/** Rock with an uneven edge, from the top down or from the bottom up. */
function edge(box: Paint, w: number, base: number, wave: number, seed: number, color: string, h: number, top: boolean): void {
  const rng = seeded(seed);
  const [a, b] = [rng() * 6, rng() * 6];
  for (let x = 0; x < w; x += 2) {
    const y = Math.round(base + (Math.sin(x * 0.031 + a) + Math.sin(x * 0.083 + b) * 0.6) * wave);
    if (top) box(color, x, 0, 2, y);
    else box(color, x, y, 2, h - y);
  }
}

function farLayer(w: number, h: number): HTMLCanvasElement {
  const W = w + SLIDE.far * 2;
  const g = blank(W, h);
  const box = painter(g);
  ditherSky(g, W, h, h - FLOOR, ['#1b1a3c', '#23234d', '#2c2f63', '#35407a', '#2c2f63']);
  const rng = seeded(12);
  for (let i = 0; i < W / 26; i++) {
    const x = rng() * W;
    crystal(box, Math.round(x), Math.round(h * 0.52 + rng() * 14), 34 + rng() * 62, 5 + rng() * 6, -1, FAR[i % 2]!);
  }
  for (let i = 0; i < 26; i++) box(rng() > 0.5 ? '#9fb4ff' : '#c9fff0', rng() * W, rng() * h * 0.6, 1, 1);
  return g.canvas;
}

function nearLayer(w: number, h: number): HTMLCanvasElement {
  const W = w + SLIDE.near * 2;
  const g = blank(W, h);
  const box = painter(g);
  const rng = seeded(29);
  edge(box, W, h * 0.46, 5, 5, '#2b2348', h, false);
  edge(box, W, h * 0.46 + 4, 5, 5, '#3b3160', h, false);
  edge(box, W, 9, 4, 9, '#2b2348', h, true);
  for (let i = 0; i < W / 58; i++) crystal(box, Math.round((i + rng() * 0.7) * 58), 6, 10 + rng() * 14, 3 + rng() * 3, 1, NEAR[i % 3]!);
  // Seams in the rock. Kept dark, so the signs and tunnels stand out in front.
  for (let y = Math.round(h * 0.56); y < h - FLOOR; y += 9) {
    for (let x = -rng() * 30; x < W; ) {
      const len = 14 + rng() * 32;
      box('#4a3e74', x, y, len, 1);
      box('#2b2348', x, y + 1, len, 1);
      x += len + 6 + rng() * 18;
    }
  }
  return g.canvas;
}

function floorLayer(w: number, h: number): HTMLCanvasElement {
  const g = blank(w, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const rng = seeded(3);
  box(INK, 0, floor, w, FLOOR);
  box('#a08ac0', 0, floor + 1, w, 2);
  box('#6d5a94', 0, floor + 3, w, FLOOR - 3);
  for (let i = 0; i < w / 9; i++) box(rng() > 0.5 ? '#55447a' : '#8674ac', rng() * w, floor + 5 + rng() * 15, 4 + rng() * 8, 2);
  for (let i = 0; i < w / 60; i++) box(GEMS[i % 4]!, rng() * w, floor + 8 + rng() * 10, 2, 2);
  return g.canvas;
}

let layers: { key: string; far: HTMLCanvasElement; near: HTMLCanvasElement; floor: HTMLCanvasElement } | null = null;
export function drawCave(ctx: Ctx, w: number, h: number, lean: number): void {
  const key = `${w}x${h}`;
  if (layers?.key !== key) layers = { key, far: farLayer(w, h), near: nearLayer(w, h), floor: floorLayer(w, h) };
  if (!drawScenery(ctx, 'mines', w, h, lean, 0.1)) {
    ctx.drawImage(layers.far, Math.round(-SLIDE.far - lean * 2 * SLIDE.far), 0);
    ctx.drawImage(layers.near, Math.round(-SLIDE.near - lean * 2 * SLIDE.near), 0);
  }
  ctx.drawImage(layers.floor, 0, 0);
}

/** The picture on the menu. */
export function drawMinesScene(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void {
  ctx.imageSmoothingEnabled = false;
  const floor = h - FLOOR;
  const half = w < 240 ? w : w * 0.5; // the words cover the right half on wide screens
  drawCave(ctx, w, h, 0);
  drawMouth(ctx, Math.round(half * 0.82), 21, floor, GEMS[2]!, false, 58);
  drawRail(ctx, w, floor - 1);
  ctx.drawImage(gremlin(0, true), Math.round(half * 0.55 - 24), 0);
  drawCart(ctx, half * 0.56, floor - 1, [0, 1, 2, 3, 0, 1, 2, 2, 0].map((i) => GEMS[i]!));
  drawZorn(ctx, half * 0.12, floor + 2, 1, 'thumb', look.coat, look.goggles);
  drawLouie(ctx, half * 0.12 + LOUIE_FOLLOW_GAP, floor + 3, 1, 'bark');
}
