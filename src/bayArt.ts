import { drawScenery } from './scenery.ts';
// Solution Bay: a sea at first light, a lighthouse whose lamp gets stronger as the
// stage goes on, a dark sea cliff behind the caves and gates, and tide pools in
// the sand. One art pixel per arena pixel.

import { drawZorn, gremlin, type Ctx, type Look } from './art.ts';
import { INK, blank, ditherSky, pixelDisc } from './backdrop.ts';
import { LOUIE_FOLLOW_GAP, drawLouie } from './louie.ts';
import { FLOOR, seeded } from './sim.ts';
import { painter, type Paint, type Place } from './sorterArt.ts';

/** How far each layer can slide to either side, in pixels. */
const SLIDE = { light: 3, cliff: 7 };
const DAWN = ['#143a66', '#1f5a86', '#3a83a0', '#74b0ae', '#c4d3ac', '#f8dc9c'];
/** What is in the pools: a clear one, a strong one, and one of each kind the Gremlin mixed. */
const POOLS = [['#2fb7c9', '#a8f3f0'], ['#8a5fd0', '#d8c0ff'], ['#e0725c', '#ffc9b4'], ['#3fae78', '#b8f5cc']] as const;

const horizon = (h: number): number => Math.round((h - FLOOR) * 0.44);

function skyAndSea(w: number, h: number): HTMLCanvasElement {
  const g = blank(w, h);
  const box = painter(g);
  const sea = horizon(h);
  ditherSky(g, w, h, sea, DAWN);
  const rng = seeded(31);
  for (let i = 0; i < 7; i++) {
    const [x, y, len] = [rng() * w - 20, sea * (0.18 + rng() * 0.6), 30 + rng() * 56];
    box('#8fc4c4', x, y, len, 3);
    box('#8fc4c4', x + 7, y - 2, len * 0.55, 2);
    box('#e9ecc6', x + 3, y + 3, len - 8, 1);
  }
  box('#1c6f8c', 0, sea, w, h - sea);
  box('#dff3d8', 0, sea, w, 1);
  for (let y = sea + 2; y < h - FLOOR; y += 3) {
    for (let x = -rng() * 24; x < w; ) {
      const len = 5 + rng() * (6 + (y - sea) * 0.35);
      box(rng() > 0.6 ? '#5fb6bc' : '#2f8aa2', x, y, len, 1);
      x += len + 6 + rng() * 26;
    }
  }
  return g.canvas;
}

/** The middle of the lamp, on the layer it is drawn on. */
const lamp = (w: number, h: number): readonly [number, number] => [Math.round(w * 0.87) + SLIDE.light, Math.round(horizon(h) * 0.46)];

function lighthouse(box: Paint, g: Ctx, x: number, top: number, base: number): void {
  // The rock it stands on.
  for (let i = 0; i < 26; i++) box(i < 2 ? '#5c7f8c' : '#2e4c60', x - 14 - i * 1.6, base - 14 + i, 28 + i * 3.2, 1);
  for (let y = top + 8; y < base - 12; y++) {
    const half = 6 + Math.round(((y - top) / (base - top)) * 5);
    const red = Math.floor((y - top - 8) / 11) % 2 === 1;
    box(INK, x - half - 1, y, half * 2 + 3, 1);
    box(red ? '#c5483f' : '#f2ead6', x - half, y, half * 2 + 1, 1);
    box(red ? '#e8776a' : '#ffffff', x - half, y, 2, 1);
    box(red ? '#8a2b30' : '#b9b7bb', x + half - 3, y, 4, 1);
  }
  box(INK, x - 10, top + 6, 21, 4);
  box('#56607e', x - 9, top + 7, 19, 2);
  box(INK, x - 7, top - 8, 15, 15);
  box('#6b7178', x - 6, top - 7, 13, 13);
  for (let i = 0; i < 6; i++) box(i ? '#c5483f' : INK, x - 1 - i * 1.4, top - 14 + i, 3 + i * 2.8, 1);
  pixelDisc(g, x, top, 4, '#c9b478');
}

function light(w: number, h: number): HTMLCanvasElement {
  const g = blank(w + SLIDE.light * 2, h);
  const [x, y] = lamp(w, h);
  lighthouse(painter(g), g, x, y, horizon(h) + 12);
  return g.canvas;
}

function cliff(w: number, h: number): HTMLCanvasElement {
  const W = w + SLIDE.cliff * 2;
  const g = blank(W, h);
  const box = painter(g);
  const rng = seeded(17);
  const top = Math.round((h - FLOOR) * 0.62);
  const [a, b] = [rng() * 6, rng() * 6];
  for (let x = 0; x < W; x += 2) {
    const y = Math.round(top + (Math.sin(x * 0.035 + a) + Math.sin(x * 0.09 + b) * 0.6) * 5);
    box('#e4f4ec', x, y - 2, 2, 2); // foam where the sea meets the rock
    box('#4f7f86', x, y, 2, 2);
    box('#24475a', x, y + 2, 2, h - y);
  }
  // Seams and barnacles. Kept dark, so the signs stand out in front.
  for (let y = top + 14; y < h - FLOOR; y += 9) {
    for (let x = -rng() * 30; x < W; ) {
      const len = 14 + rng() * 32;
      box('#2f586a', x, y, len, 1);
      box('#1b3748', x, y + 1, len, 1);
      x += len + 6 + rng() * 18;
    }
  }
  for (let i = 0; i < W / 14; i++) box(i % 3 ? '#4f7f86' : '#86b3ac', rng() * W, top + 14 + rng() * (h - FLOOR - top - 18), 2, 2);
  return g.canvas;
}

/** A tide pool seen from the side of the beach: a flat oval of `half` pixels to each side. */
function pool(box: Paint, x: number, y: number, half: number, [color, shine]: readonly [string, string]): void {
  for (let i = -3; i <= 3; i++) {
    const r = Math.round(half * Math.sqrt(1 - (i / 4) ** 2));
    box('#7a5c40', x - r - 2, y + i, r * 2 + 4, 1);
    box(color, x - r, y + i, r * 2, 1);
  }
  box(shine, x - half * 0.5, y - 2, half * 0.6, 1);
  box(shine, x + half * 0.1, y, half * 0.4, 1);
}

function sand(w: number, h: number): HTMLCanvasElement {
  const g = blank(w, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const rng = seeded(8);
  box(INK, 0, floor, w, FLOOR);
  box('#ffeeb8', 0, floor + 1, w, 2);
  box('#d9b679', 0, floor + 3, w, FLOOR - 3);
  for (let i = 0; i < w / 6; i++) box(rng() > 0.5 ? '#c39c60' : '#f0d49a', rng() * w, floor + 5 + rng() * 16, 2 + rng() * 6, 1);
  for (let i = 0; i * 92 + 40 < w; i++) pool(box, Math.round(i * 92 + 40 + rng() * 22), floor + 13 + Math.round(rng() * 3), 15 + Math.round(rng() * 9), POOLS[i % 4]!);
  return g.canvas;
}

interface Layers { key: string; sky: HTMLCanvasElement; light: HTMLCanvasElement; cliff: HTMLCanvasElement; sand: HTMLCanvasElement }
let layers: Layers | null = null;

/** Everything behind the players. `done` runs from 0 to 1 over the stage, and the lamp with it. */
export function drawBay(ctx: Ctx, w: number, h: number, lean: number, done: number): void {
  const key = `${w}x${h}`;
  if (layers?.key !== key) layers = { key, sky: skyAndSea(w, h), light: light(w, h), cliff: cliff(w, h), sand: sand(w, h) };
  const illustrated = drawScenery(ctx, 'solutions', w, h, lean, 0.16);
  if (!illustrated) ctx.drawImage(layers.sky, 0, 0);
  const shift = Math.round(-SLIDE.light - lean * 2 * SLIDE.light);
  const [x, y] = [lamp(w, h)[0] + shift, lamp(w, h)[1]];
  if (done > 0) {
    // The beam, in rows of a checkered pattern like the sky.
    ctx.fillStyle = '#fff6c4';
    const reach = Math.round(x * Math.min(1, done));
    for (let i = 6; i < reach; i++) {
      const half = 1 + Math.floor(i * 0.09);
      for (let k = -half; k <= half; k++) if ((x - i + y + k) % 2 === 0) ctx.fillRect(x - i, y + k, 1, 1);
    }
  }
  ctx.drawImage(layers.light, shift, 0);
  if (done > 0) {
    pixelDisc(ctx, x, y, 4, '#ffe14d');
    pixelDisc(ctx, x, y, 2, '#ffffff');
  }
  ctx.drawImage(layers.cliff, Math.round(-SLIDE.cliff - lean * 2 * SLIDE.cliff), 0);
  ctx.drawImage(layers.sand, 0, 0);
}

export const BAY_PLACE: Place = { background: drawBay, bright: '#7ff3ff', gate: ['#2f7f86', '#86d3cb', '#1c5260'] };

/** The picture on the menu. */
export function drawBayScene(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void {
  ctx.imageSmoothingEnabled = false;
  const floor = h - FLOOR;
  const half = w < 240 ? w : w * 0.5; // the words cover the right half on wide screens
  // The lighthouse belongs in the part that shows, so the bay is drawn that wide. Under the words there is only sea.
  const rest = blank(Math.round(w * 1.4), h);
  drawBay(rest, rest.canvas.width, h, 0, 0);
  ctx.drawImage(rest.canvas, 0, 0);
  const g = blank(Math.round(half), h);
  drawBay(g, Math.round(half), h, 0, 0.75);
  ctx.drawImage(g.canvas, 0, 0);
  const box = painter(ctx);
  // Two beakers of the same solute, one strong and one weak.
  for (const [at, color, shine] of [[0.52, '#7a3fd0', '#c79bff'], [0.68, '#cdb6f2', '#ffffff']] as const) {
    const x = Math.round(half * at);
    box(INK, x - 12, floor - 27, 24, 30);
    box('#dff3f5', x - 11, floor - 27, 22, 29);
    box(color, x - 10, floor - 18, 20, 19);
    box(shine, x - 10, floor - 18, 20, 1);
    box('#ffffff', x - 9, floor - 25, 2, 22);
    for (let i = 0; i < 3; i++) box(INK, x + 5, floor - 14 + i * 5, 5, 1);
    box(INK, x - 14, floor - 28, 28, 2);
  }
  ctx.drawImage(gremlin(0, true), Math.round(half * 0.42 - 24), 0);
  drawZorn(ctx, half * 0.13, floor + 2, 1, 'thumb', look.coat, look.goggles);
  drawLouie(ctx, half * 0.13 + LOUIE_FOLLOW_GAP, floor + 3, 1, 'bark');
}
