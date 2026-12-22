import { drawScenery } from './scenery.ts';
// The place Energy Volcano stands in: a workshop inside the crater. Lava runs down
// the far wall, pipes and gauges cover the near one, and the gauges turn from red
// to green as the stage goes on. One art pixel per arena pixel.

import { drawZorn, gremlin, type Ctx, type Look } from './art.ts';
import { INK, blank, ditherSky, pixelDisc } from './backdrop.ts';
import { LOUIE_FOLLOW_GAP, drawLouie } from './louie.ts';
import { FLOOR, seeded } from './sim.ts';
import { painter, type Paint, type Place } from './sorterArt.ts';

/** How far each layer can slide to either side, in pixels. */
const SLIDE = { falls: 3, works: 7 };
const GLOW = ['#120c22', '#1f1029', '#3a1530', '#6b2030', '#a83a2a', '#e0702c'];
const ROCK = { dark: '#1a1022', mid: '#2c1830', edge: '#4d2838' };

/** The crater: a dark hole of night sky at the top, and a glow that rises from below. */
function crater(w: number, h: number): HTMLCanvasElement {
  const g = blank(w, h);
  const box = painter(g);
  const floor = h - FLOOR;
  ditherSky(g, w, h, floor, GLOW);
  const rng = seeded(31);
  for (let i = 0; i < w / 12; i++) box('#ffffff', w * 0.25 + rng() * w * 0.5, rng() * floor * 0.18, 1, 1);
  // The walls lean in from both sides, in steps.
  for (const [reach, color, edge, seed] of [[0.34, ROCK.mid, ROCK.edge, 3], [0.2, ROCK.dark, '#38203a', 9]] as const) {
    const step = seeded(seed);
    let [l, r] = [0, 0];
    for (let y = 0; y < floor; y++) {
      if (y % 5 === 0) {
        const lean = reach * (1 - (y / floor) * 0.75);
        l = Math.round(w * lean + step() * 7);
        r = Math.round(w * lean + step() * 7);
      }
      box(color, 0, y, l, 1);
      box(color, w - r, y, r, 1);
      box(edge, l - 1, y, 1, 1);
      box(edge, w - r, y, 1, 1);
    }
    for (let i = 0; i < w / 6; i++) {
      const y = step() * floor;
      const x = step() * w * reach * (1 - (y / floor) * 0.75) * 0.8;
      box(edge, i % 2 ? x : w - x - 5, y, 3 + step() * 4, 1);
    }
  }
  return g.canvas;
}

/** Two lava falls and the lake they feed. */
function falls(w: number, h: number): HTMLCanvasElement {
  const W = w + SLIDE.falls * 2;
  const g = blank(W, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const lake = floor - 26;
  const rng = seeded(8);
  for (const [p, wide, top] of [[0.29, 9, 0.3], [0.73, 13, 0.2]] as const) {
    const x = Math.round(W * p);
    const from = Math.round(floor * top);
    box(INK, x - 4, from - 3, wide + 8, 5);
    box(ROCK.edge, x - 3, from - 2, wide + 6, 2);
    box('#c93a1e', x - 1, from, wide + 2, lake - from);
    box('#ff7a2a', x, from, wide, lake - from);
    box('#ffc24a', x + 2, from, 2, lake - from);
    for (let y = from + 4; y < lake; y += 7) box(rng() > 0.5 ? '#ffe08a' : '#e2541f', x + 1 + rng() * (wide - 3), y, 2, 4);
  }
  box('#7a1d1a', 0, lake - 1, W, 1);
  box('#c93a1e', 0, lake, W, floor - lake);
  box('#ff7a2a', 0, lake + 2, W, 4);
  for (let i = 0; i < W / 7; i++) box(i % 3 ? '#ffc24a' : '#8f2418', rng() * W, lake + 1 + rng() * 22, 4 + rng() * 10, 1);
  return g.canvas;
}

type Gauge = readonly [number, number];

function pipe(box: Paint, x: number, y: number, w: number, h: number): void {
  const flat = w > h;
  box(INK, x, y, w, h);
  box('#6d4a4a', x + 1, y + 1, w - 2, h - 2);
  if (flat) {
    box('#b98672', x + 1, y + 2, w - 2, 1);
    for (let k = x + 14; k < x + w - 6; k += 34) {
      box(INK, k, y - 1, 6, h + 2);
      box('#8d6258', k + 1, y, 4, h);
    }
  } else {
    box('#b98672', x + 2, y + 1, 1, h - 2);
    for (let k = y + 12; k < y + h - 6; k += 30) {
      box(INK, x - 1, k, w + 2, 6);
      box('#8d6258', x, k + 1, w, 4);
    }
  }
}

/** The Gremlin's machines: pipes, boilers and gauges. The needles are drawn later. */
function works(w: number, h: number): { image: HTMLCanvasElement; gauges: Gauge[] } {
  const W = w + SLIDE.works * 2;
  const g = blank(W, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const gauges: Gauge[] = [];
  const gauge = (x: number, y: number): void => {
    pixelDisc(g, x, y, 7, INK);
    pixelDisc(g, x, y, 6, '#b98672');
    pixelDisc(g, x, y, 4, INK);
    gauges.push([x, y]);
  };
  const high = Math.round(floor * 0.34);
  pipe(box, -4, high, W + 8, 8);
  const columns = (w < 360 ? [0.04, 0.5, 0.96] : [0.03, 0.27, 0.5, 0.73, 0.97]).map((p) => Math.round(p * W));
  for (const [i, x] of columns.entries()) {
    pipe(box, x - 4, high + 6, 8, floor - high - 6);
    gauge(x, high + 4);
    if (i % 2) continue;
    // A boiler at the foot of every other pipe, with a hot window.
    box(INK, x - 17, floor - 40, 34, 40);
    box('#54313f', x - 16, floor - 39, 32, 39);
    box('#8d5560', x - 16, floor - 39, 32, 2);
    box(INK, x - 9, floor - 27, 18, 13);
    box('#ff7a2a', x - 8, floor - 26, 16, 11);
    box('#ffc24a', x - 8, floor - 20, 16, 5);
    for (const k of [-5, 0, 5]) box(INK, x + k, floor - 26, 1, 11);
    for (const dx of [-14, 12]) for (const y of [-36, -6]) box('#c98d86', x + dx, floor + y, 2, 2);
  }
  // Chains from the top, for the height.
  for (const p of [0.15, 0.62, 0.86]) for (let y = 0; y < high - 6; y += 5) box(y % 2 ? INK : '#3d2536', p * W, y, 2, 4);
  return { image: g.canvas, gauges };
}

function ground(w: number): HTMLCanvasElement {
  const g = blank(w, FLOOR);
  const box = painter(g);
  const rng = seeded(4);
  box(INK, 0, 0, w, FLOOR);
  box('#c9a08e', 0, 1, w, 1);
  for (let x = 0; x < w; x += 24) {
    box('#5a3a48', x, 2, 23, FLOOR - 3);
    box('#80566a', x, 2, 23, 2);
    box('#3c2433', x, FLOOR - 4, 23, 3);
    for (let i = 0; i < 4; i++) box('#4a2d3c', x + 2 + rng() * 16, 7 + rng() * (FLOOR - 13), 3, 1);
  }
  // Lava shows in the cracks between some of the slabs.
  for (let x = 23; x < w; x += 72) {
    box('#ff7a2a', x, 3, 1, FLOOR - 5);
    box('#ffc24a', x, 8, 1, 5);
  }
  return g.canvas;
}

let layers: { key: string; crater: HTMLCanvasElement; falls: HTMLCanvasElement; works: ReturnType<typeof works>; ground: HTMLCanvasElement } | null = null;

function background(ctx: Ctx, w: number, h: number, lean: number, done: number): void {
  const key = `${w}x${h}`;
  if (layers?.key !== key) layers = { key, crater: crater(w, h), falls: falls(w, h), works: works(w, h), ground: ground(w) };
  const box = painter(ctx);
  const illustrated = drawScenery(ctx, 'volcano', w, h, lean, 0.16);
  if (!illustrated) ctx.drawImage(layers.crater, 0, 0);
  if (!illustrated) ctx.drawImage(layers.falls, Math.round(-SLIDE.falls - lean * 2 * SLIDE.falls), 0);
  const at = Math.round(-SLIDE.works - lean * 2 * SLIDE.works);
  ctx.drawImage(layers.works.image, at, 0);
  const { gauges } = layers.works;
  gauges.forEach(([x, y], i) => {
    // Red and to the right while the machine runs too hot, green and upright once it is fixed.
    const fixed = done * gauges.length > i + 0.5;
    box(fixed ? '#35c98a' : '#ff4d4d', x + at - 3, y - 2, 7, 5);
    box('#ffffff', x + at, y - 2, 1, 3);
    if (!fixed) box('#ffffff', x + at + 1, y - 2, 2, 1);
  });
  ctx.drawImage(layers.ground, 0, h - FLOOR);
}

export const VOLCANO_PLACE: Place = { background, bright: '#ffb13d', gate: ['#7a4654', '#c98d86', '#4a2838'] };

/** The picture on the menu. */
export function drawVolcanoScene(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void {
  ctx.imageSmoothingEnabled = false;
  const box = painter(ctx);
  const floor = h - FLOOR;
  const half = w < 240 ? w : w * 0.5; // the words cover the right half on wide screens
  background(ctx, w, h, 0, 0.4);
  // A sign with an energy hill: up over the peak, and down to a lower line.
  const [l, top, sw, sh] = [Math.round(half * 0.5), floor - 66, 62, 44];
  for (const x of [l + 10, l + sw - 14]) {
    box(INK, x - 1, top + sh, 6, floor - top - sh);
    box('#8d6258', x, top + sh, 4, floor - top - sh);
  }
  box(INK, l, top, sw, sh);
  box('#c98d86', l + 1, top + 1, sw - 2, sh - 2);
  box('#10243a', l + 3, top + 3, sw - 6, sh - 6);
  for (let i = 0; i < sw - 12; i++) {
    const t = i / (sw - 13);
    const end = t < 0.45 ? 16 : 7;
    const rise = Math.max(0, 1 - Math.abs(t - 0.45) / 0.27);
    const y = end + (34 - end) * rise * rise * (3 - 2 * rise);
    box(t < 0.45 ? '#ffb13d' : '#ff7a2a', l + 6 + i, top + sh - 4 - y, 1, 3);
  }
  ctx.drawImage(gremlin(0, true), Math.round(half * 0.34 - 24), 0);
  drawZorn(ctx, half * 0.13, floor + 2, 1, 'thumb', look.coat, look.goggles);
  drawLouie(ctx, half * 0.13 + LOUIE_FOLLOW_GAP, floor + 3, 1, 'bark');
}
