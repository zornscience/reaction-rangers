import { drawScenery } from './scenery.ts';
// The place Spark Station stands in: a stormy dusk, a town whose windows light up
// as the stage goes on, pylons and coils. One art pixel per arena pixel.

import { drawZorn, gremlin, type Ctx, type Look } from './art.ts';
import { INK, blank, ditherSky, pixelDisc } from './backdrop.ts';
import { drawTextCentred } from './font.ts';
import { LOUIE_FOLLOW_GAP, drawLouie } from './louie.ts';
import { FLOOR, seeded } from './sim.ts';
import { painter, type Paint, type Place } from './sorterArt.ts';

/** How far each layer can slide to either side, in pixels. */
const SLIDE = { town: 3, pylons: 7 };
const DUSK = ['#17143f', '#2a2060', '#4a2f7c', '#7a4288', '#b85f84', '#ef9a6e'];

function sky(w: number, h: number): HTMLCanvasElement {
  const g = blank(w, h);
  const box = painter(g);
  const floor = h - FLOOR;
  ditherSky(g, w, h, floor * 0.86, DUSK);
  const rng = seeded(12);
  for (let i = 0; i < w / 9; i++) box(i % 4 ? '#8c86cf' : '#ffffff', rng() * w, rng() * floor * 0.35, 1, 1);
  // Long flat clouds, lit from below.
  for (let i = 0; i < 7; i++) {
    const [x, y, len] = [rng() * w - 20, 16 + rng() * floor * 0.5, 40 + rng() * 70];
    box('#3a2a6c', x, y, len, 4);
    box('#3a2a6c', x + 8, y - 3, len * 0.6, 3);
    box('#c9708c', x + 3, y + 4, len - 8, 1);
  }
  return g.canvas;
}

type Lamp = readonly [number, number];

/** The town on the far side. Its windows are drawn dark here, and lit later. */
function town(w: number, h: number): { image: HTMLCanvasElement; lamps: Lamp[] } {
  const g = blank(w + SLIDE.town * 2, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const rng = seeded(5);
  const lamps: Lamp[] = [];
  for (const [base, tall, color, edge, windows] of [[0.8, 0.46, '#43306f', '#5a3f86', false], [0.95, 0.42, '#2a2152', '#46397c', true]] as const) {
    let x = -6;
    while (x < g.canvas.width) {
      const bw = 18 + Math.floor(rng() * 20);
      const top = Math.round(floor * base - floor * tall * (0.45 + rng() * 0.55));
      box(color, x, top, bw, floor - top);
      box(edge, x, top, bw, 1);
      box(edge, x, top, 1, floor - top);
      if (rng() > 0.6) box(color, x + bw / 2, top - 9, 2, 9);
      if (windows) for (let y = top + 6; y < floor - 8; y += 9) for (let k = x + 4; k < x + bw - 4; k += 7) if (rng() > 0.3) {
        box('#1a1538', k, y, 3, 4);
        lamps.push([k, y]);
      }
      x += bw + Math.floor(rng() * 5);
    }
  }
  // In a mixed order, so light spreads over the whole town.
  return { image: g.canvas, lamps: lamps.map((l) => [rng(), l] as const).sort((a, b) => a[0] - b[0]).map(([, l]) => l) };
}

function pylon(g: Ctx, x: number, foot: number, tall: number): void {
  const box = painter(g);
  for (let i = 0; i < tall; i++) {
    const half = 2 + Math.round((i / tall) ** 1.6 * 12);
    box('#17132f', x - half, foot - tall + i, 2, 1);
    box('#17132f', x + half - 1, foot - tall + i, 2, 1);
    const cross = i % 14;
    box('#17132f', x - half + (cross / 14) * half * 2, foot - tall + i, 1, 1);
    box('#17132f', x + half - (cross / 14) * half * 2, foot - tall + i, 1, 1);
  }
  for (const y of [8, 22]) {
    box('#17132f', x - 16, foot - tall + y, 33, 2);
    for (const dx of [-15, 13]) box('#a9b0d8', x + dx, foot - tall + y + 2, 2, 4);
  }
}

/** Insulator stacks with a round cap, as on a transformer. */
function coil(box: Paint, g: Ctx, x: number, foot: number, rings: number): void {
  box('#17132f', x - 2, foot - rings * 6 - 6, 4, rings * 6 + 6);
  for (let i = 0; i < rings; i++) {
    const half = 5 + Math.floor(i * 0.7);
    const y = foot - (rings - i) * 6;
    box(INK, x - half - 1, y, half * 2 + 2, 5);
    box('#b06a4c', x - half, y + 1, half * 2, 3);
    box('#e8a878', x - half, y + 1, half * 2, 1);
  }
  pixelDisc(g, x, foot - rings * 6 - 9, 6, INK);
  pixelDisc(g, x, foot - rings * 6 - 9, 5, '#8f97d6');
  pixelDisc(g, x - 1, foot - rings * 6 - 11, 2, '#e4e9ff');
}

function yard(w: number, h: number): HTMLCanvasElement {
  const W = w + SLIDE.pylons * 2;
  const g = blank(W, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const poles = (w < 360 ? [0.06, 0.94] : [0.03, 0.5, 0.97]).map((p) => Math.round(p * W));
  const tall = Math.min(190, floor - 26);
  // Lines hang between the pylons.
  for (let i = 1; i < poles.length; i++) for (const y of [14, 28]) {
    const [a, b] = [poles[i - 1]!, poles[i]!];
    for (let x = a; x < b; x++) {
      const t = (x - a) / (b - a);
      box('#17132f', x, floor - tall + y + 4 * t * (1 - t) * 16, 1, 1);
    }
  }
  for (const x of poles) pylon(g, x, floor, tall);
  for (const p of w < 360 ? [0.2, 0.8] : [0.14, 0.37, 0.63, 0.86]) coil(box, g, Math.round(p * W), floor, 6);
  // A fence along the yard.
  box('#17132f', 0, floor - 16, W, 1);
  box('#17132f', 0, floor - 5, W, 1);
  for (let x = 0; x < W; x += 5) box('#17132f', x, floor - 18, 1, 18);
  return g.canvas;
}

function ground(w: number): HTMLCanvasElement {
  const g = blank(w, FLOOR);
  const box = painter(g);
  box(INK, 0, 0, w, FLOOR);
  box('#d6dcf6', 0, 1, w, 1);
  // Safety stripes, then steel plates with rivets.
  for (let x = 0; x < w; x++) for (let y = 0; y < 4; y++) box((x + y) % 12 < 6 ? '#ffcf3f' : '#2a2540', x, 2 + y, 1, 1);
  box(INK, 0, 6, w, 1);
  for (let x = 0; x < w; x += 40) {
    box('#4b5590', x, 7, 39, FLOOR - 8);
    box('#6d78b8', x, 7, 39, 1);
    box('#343b6c', x, FLOOR - 3, 39, 2);
    for (const dx of [2, 35]) for (const y of [10, FLOOR - 7]) box('#a9b3e0', x + dx, y, 2, 2);
    for (let i = 8; i < 32; i += 6) box('#5d68a4', x + i, 13 + ((i / 2) % 3), 3, 1);
  }
  return g.canvas;
}

let layers: { key: string; sky: HTMLCanvasElement; town: ReturnType<typeof town>; yard: HTMLCanvasElement; ground: HTMLCanvasElement } | null = null;

function background(ctx: Ctx, w: number, h: number, lean: number, done: number): void {
  const key = `${w}x${h}`;
  if (layers?.key !== key) layers = { key, sky: sky(w, h), town: town(w, h), yard: yard(w, h), ground: ground(w) };
  const box = painter(ctx);
  const illustrated = drawScenery(ctx, 'spark', w, h, lean, 0.16);
  if (!illustrated) ctx.drawImage(layers.sky, 0, 0);
  const at = Math.round(-SLIDE.town - lean * 2 * SLIDE.town);
  ctx.save();
  if (illustrated) ctx.globalAlpha = 0.65;
  ctx.drawImage(layers.town.image, at, 0);
  ctx.restore();
  const { lamps } = layers.town;
  for (const [x, y] of lamps.slice(0, Math.round(lamps.length * (0.06 + done * 0.94)))) {
    box('#ffd766', x + at, y, 3, 4);
    box('#fff6cf', x + at, y, 3, 1);
  }
  ctx.drawImage(layers.yard, Math.round(-SLIDE.pylons - lean * 2 * SLIDE.pylons), 0);
  ctx.drawImage(layers.ground, 0, h - FLOOR);
}

export const SPARK_PLACE: Place = { background, bright: '#5fe0ff', gate: ['#46609c', '#83a4de', '#2a3a68'] };

/** The picture on the menu. */
export function drawSparkScene(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void {
  ctx.imageSmoothingEnabled = false;
  const box = painter(ctx);
  const floor = h - FLOOR;
  const half = w < 240 ? w : w * 0.5; // the words cover the right half on wide screens
  background(ctx, w, h, 0, 0.45);
  // Two gates: an electron on its way out of one and into the other.
  const [a, b] = [Math.round(half * 0.5), Math.round(half * 0.84)];
  const y = floor - 62;
  box(INK, a - 1, y - 11, b - a + 4, 4);
  box(SPARK_PLACE.bright, a, y - 10, b - a + 2, 2);
  for (const [x, text] of [[a, '+'], [b, '−']] as const) {
    box(INK, x - 1, y - 9, 4, 10);
    box(SPARK_PLACE.bright, x, y - 9, 2, 10);
    box(INK, x - 19, y, 38, 63);
    box('#46609c', x - 18, y + 1, 36, 62);
    box('#83a4de', x - 18, y + 1, 36, 2);
    box(INK, x - 12, y + 26, 24, 37);
    box('#1b1a3c', x - 11, y + 27, 22, 36);
    box(INK, x - 14, y + 5, 28, 17);
    box('#f6f0dc', x - 13, y + 6, 26, 15);
    drawTextCentred(ctx, text, x, y + 7, INK, 2);
  }
  const e = Math.round((a + b) / 2);
  pixelDisc(ctx, e, y - 9, 8, INK);
  pixelDisc(ctx, e, y - 9, 7, '#33b6ff');
  pixelDisc(ctx, e - 2, y - 11, 3, '#d3f3ff');
  box(INK, e - 3, y - 10, 7, 3);
  ctx.drawImage(gremlin(0, true), Math.round(half * 0.3 - 24), 0);
  drawZorn(ctx, half * 0.13, floor + 2, 1, 'thumb', look.coat, look.goggles);
  drawLouie(ctx, half * 0.13 + LOUIE_FOLLOW_GAP, floor + 3, 1, 'bark');
}
