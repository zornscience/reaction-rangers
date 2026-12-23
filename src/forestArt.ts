import { drawScenery } from './scenery.ts';
// Bond Forest on the canvas: a clearing between two old trees, the molecule
// that grows in it, a stump for each thing to set, and the sun going down. One
// art pixel per arena pixel. The words on the stumps are HTML, laid over them.

import { drawPad, drawPops, drawSurge, drawZorn, gremlin, sprite, type Ctx, type Look, type Pose } from './art.ts';
import { INK, blank, ditherSky, pixelDisc, pixelRing } from './backdrop.ts';
import { drawTextCentred } from './font.ts';
import type { ForestSim } from './forestSim.ts';
import { LOUIE_FOLLOW_GAP, drawLouie } from './louie.ts';
import { SHAPES, built, shapeOf, target, type Built, type ForestTarget, type Molecule, type Shape, type Slot } from './molecules.ts';
import { FLOOR, PLAYER, seeded } from './sim.ts';

const SLIDE = { far: 3, near: 8 };
const DAY = ['#2f7f9c', '#4fa3a4', '#86c4a0', '#d3dd9a', '#ffe9a6'];
const DUSK = ['#2a1f58', '#5a2f72', '#a04672', '#e2785c', '#ffc06a'];
const GOLD = '#ffcf3f';
/** Radius of an atom. */
const R = 9;

type Paint = (color: string, x: number, y: number, w: number, h: number) => void;
const painter = (g: Ctx): Paint => (color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** A line of square dots, never smoothed. */
function stroke(box: Paint, color: string, x0: number, y0: number, x1: number, y1: number, size = 2, skip = 0): void {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) {
    if (skip && Math.floor(i / skip) % 2) continue;
    box(color, x0 + ((x1 - x0) * i) / n - size / 2, y0 + ((y1 - y0) * i) / n - size / 2, size, size);
  }
}

// The forest ---------------------------------------------------------------------

/** Light at the end of the clearing. */
const glowY = (floor: number): number => floor - 34;

function sky(w: number, h: number, colors: readonly string[]): HTMLCanvasElement {
  const g = blank(w, h);
  ditherSky(g, w, h, glowY(h - FLOOR) + 10, colors);
  return g.canvas;
}

/** A row of trunks that run off the top, and the bushes at their feet. */
function trunks(w: number, h: number, slide: number, seed: number, step: number, color: string, edge: string, bush: string, wide: number, open: number): HTMLCanvasElement {
  const W = w + slide * 2;
  const g = blank(W, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const rng = seeded(seed);
  for (let x = rng() * step; x < W; x += step * (0.7 + rng() * 0.7)) {
    // The middle stays open, so the molecule has a plain, bright background.
    if (Math.abs(x - W / 2) < W * open) continue;
    const t = Math.round(wide * (0.7 + rng() * 0.6));
    box(color, x, 0, t, floor);
    box(edge, x, 0, Math.max(1, t / 5), floor);
    for (let y = 30 + rng() * 40; y < floor - 30; y += 34 + rng() * 40) {
      const side = rng() > 0.5 ? 1 : -1;
      const from = side > 0 ? x + t : x;
      for (let i = 0; i < 9 + wide; i++) box(color, from + side * i, y - i * 0.8, 3, 3);
    }
  }
  for (let x = -10; x < W; x += 9) {
    const r = Math.round(7 + rng() * 8 + (Math.abs(x - W / 2) / W) * 14);
    pixelDisc(g, Math.round(x), floor - 2, r, bush);
  }
  return g.canvas;
}

/** Leaves along the top and the two old trees that lean in at the sides. */
function frame(w: number, h: number): HTMLCanvasElement {
  const g = blank(w, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const rng = seeded(12);
  const thick = w < 360 ? 11 : 24;
  for (let y = 0; y < floor; y++) {
    const lean = Math.round(((floor - y) / floor) ** 2 * 10 + Math.sin(y * 0.09) * 2 + Math.max(0, y - floor + 14) * 0.7);
    for (const right of [false, true]) {
      const t = thick + lean;
      const x = right ? w - t : 0;
      box('#3b2a36', x, y, t, 1);
      box(INK, right ? x - 1 : t, y, 1, 1);
      box('#5a4048', right ? x + 1 : t - 4, y, 3, 1);
      if (y % 11 < 2) box('#2a1d2a', x + rng() * t * 0.6, y, 5, 1);
    }
  }
  const leaves = (x: number, y: number, r: number): void => {
    pixelDisc(g, Math.round(x), Math.round(y + 1), r + 1, '#0f2a2c');
    pixelDisc(g, Math.round(x), Math.round(y), r, '#1d5240');
    pixelDisc(g, Math.round(x - 2), Math.round(y - 2), Math.max(1, r - 3), '#2b7048');
    for (let i = 0; i < r; i++) box(i % 3 ? '#3f9054' : '#7cc46a', x - r + rng() * r * 1.6, y - r * 0.6 + rng() * r, 2, 1);
  };
  for (let x = -6; x < w + 8; x += 11) {
    const edge = Math.abs(x - w / 2) / (w / 2);
    leaves(x, 1 + edge * 7 + rng() * 5, Math.round(8 + edge * 7));
  }
  for (const x of [2, w - 2]) for (let i = 0; i < 3; i++) leaves(x + (rng() - 0.5) * 18, 24 + i * 13, 10 - i * 2);
  return g.canvas;
}

/** Moss, roots and small mushrooms. */
function ground(w: number): HTMLCanvasElement {
  const g = blank(w, FLOOR);
  const box = painter(g);
  const rng = seeded(5);
  box(INK, 0, 0, w, FLOOR);
  box('#b6e07a', 0, 1, w, 1);
  box('#58a05a', 0, 2, w, 3);
  box('#2f2438', 0, 5, w, FLOOR - 5);
  for (let x = 0; x < w; x += 3) box('#58a05a', x, 5, 1, 1 + Math.floor(rng() * 2));
  return g.canvas;
}

interface Layers { key: string; day: HTMLCanvasElement; dusk: HTMLCanvasElement; far: HTMLCanvasElement; near: HTMLCanvasElement; frame: HTMLCanvasElement; ground: HTMLCanvasElement }
let layers: Layers | null = null;
function made(w: number, h: number): Layers {
  const key = `${w}x${h}`;
  if (layers?.key !== key) {
    layers = {
      key, day: sky(w, h, DAY), dusk: sky(w, h, DUSK), frame: frame(w, h), ground: ground(w),
      far: trunks(w, h, SLIDE.far, 41, 26, '#4f8f84', '#6fae96', '#3f7f6c', 7, 0.12),
      near: trunks(w, h, SLIDE.near, 9, 44, '#27504f', '#3c6c60', '#22504a', 13, 0.3),
    };
  }
  return layers;
}

/** `day` runs from 0, the sun high, to 1, the sun gone. */
export function drawForest(ctx: Ctx, w: number, h: number, lean: number, day: number): void {
  const l = made(w, h);
  const floor = h - FLOOR;
  const illustrated = drawScenery(ctx, 'forest', w, h, lean, 0.12 + day * 0.23);
  if (!illustrated) {
    ctx.drawImage(l.day, 0, 0);
    ctx.globalAlpha = Math.max(0, day - 0.35) / 0.65;
    ctx.drawImage(l.dusk, 0, 0);
    ctx.globalAlpha = 1;
  }
  if (day < 1) {
    const y = Math.round(26 + day * (glowY(floor) - 14));
    const x = Math.round(w * 0.24);
    pixelDisc(ctx, x, y, 12, day > 0.6 ? '#ffb45a' : '#ffe98a');
    pixelDisc(ctx, x, y, 9, day > 0.6 ? '#ffd98a' : '#fffbe0');
  }
  if (!illustrated) {
    ctx.drawImage(l.far, Math.round(-SLIDE.far - lean * 2 * SLIDE.far), 0);
    ctx.drawImage(l.near, Math.round(-SLIDE.near - lean * 2 * SLIDE.near), 0);
    ctx.drawImage(l.frame, 0, 0);
  }
  ctx.drawImage(l.ground, 0, floor);
}

// Molecules ----------------------------------------------------------------------

type Point = readonly [number, number];

/** Where the outer atoms go, left to right, one bond length from the center. The last two of each solid shape lean toward us and away. */
const SPOTS: Record<Shape, readonly Point[]> = {
  linear: [[-1, 0], [1, 0]],
  planar: [[-0.87, 0.5], [0, -1], [0.87, 0.5]],
  bent: [[-0.79, 0.61], [0.79, 0.61]],
  tetrahedral: [[-0.94, 0.33], [0, -1], [0.3, 0.92], [0.94, 0.33]],
  pyramidal: [[-0.92, 0.42], [0.12, 0.98], [0.92, 0.42]],
};
/** How far the center moves, so that the whole shape stays in the middle. */
const SHIFT: Record<Shape, number> = { linear: 0, planar: 0.25, bent: -0.3, tetrahedral: 0.03, pyramidal: -0.45 };
/** Laid flat, the way a Lewis structure is written. */
const FLAT: Record<number, readonly Point[]> = { 1: [[1, 0]], 2: [[-1, 0], [1, 0]], 3: [[-1, 0], [0, -1], [1, 0]], 4: [[-1, 0], [0, -1], [0, 1], [1, 0]] };

export interface Layout {
  center: Point;
  outer: Point[];
  /** The shape it is bent to, or null while it lies flat. */
  shape: Shape | null;
}

/** Between the leaves and Mr. Zorn's head. */
const room = (floor: number): { mid: number; r: number } => {
  const [top, bottom] = [36, floor - 63];
  return { mid: Math.round((top + bottom) / 2), r: Math.min(56, (bottom - top) / 2 - R - 4) };
};

export function layoutOf(m: Molecule, shape: Shape | null, w: number, floor: number, bend = 1): Layout {
  const { mid, r } = room(floor);
  const n = m.outer.length;
  const flat = FLAT[n]!;
  const spots = shape && n > 1 ? SPOTS[shape] : flat;
  // A flat structure may be wider than it is high. A bent one keeps its angles true.
  const wide = Math.min(w * 0.24, r * 1.7);
  const len = shape ? r * 1.06 : r;
  const cx = Math.round(n === 1 ? w / 2 - wide / 2 : w / 2);
  const cy = mid + Math.round((shape && n > 1 ? SHIFT[shape] : n === 3 ? 0.4 : 0) * r * bend);
  const at = (i: number): Point => {
    const [fx, fy] = flat[i]!;
    const [sx, sy] = spots[i] ?? flat[i]!;
    const from: Point = [fx * wide, fy * r];
    const to: Point = shape && n > 1 ? [sx * len, sy * len] : from;
    return [Math.round(cx + from[0] + (to[0] - from[0]) * bend), Math.round(cy + from[1] + (to[1] - from[1]) * bend)];
  };
  return { center: [cx, cy], outer: m.outer.map((_, i) => at(i)), shape };
}

const ATOM: Record<string, readonly [string, string, string]> = {
  H: ['#eef1ff', '#ffffff', '#a9b0d6'], C: ['#4a5170', '#8089ad', '#2b3049'], N: ['#3f6fe0', '#8fb4ff', '#24429a'], O: ['#dc3b46', '#ff9a94', '#8c1c34'], F: ['#9fd84a', '#dcff9a', '#5c8f22'],
  Cl: ['#2fa85c', '#86e8a4', '#176a40'], Br: ['#a5502c', '#e2946a', '#662a18'], I: ['#8648c4', '#c79af0', '#4f2580'], S: ['#f0c838', '#fff0a0', '#a87d16'], P: ['#f0893a', '#ffc489', '#a14f17'],
  Si: ['#b79a76', '#e6d2b2', '#7a6245'], B: ['#e79a9a', '#ffd0ca', '#a35c66'],
};
const DARK_TEXT = new Set(['H', 'F', 'S', 'Si', 'B', 'P']);

const ball = (symbol: string): HTMLCanvasElement => sprite(`atom-${symbol}`, R * 2 + 3, R * 2 + 3, (_, g) => {
  const [base, hi, lo] = ATOM[symbol]!;
  const c = R + 1;
  pixelDisc(g, c, c, R + 1, INK);
  pixelDisc(g, c, c, R, lo);
  pixelDisc(g, c - 1, c - 1, R - 1, base);
  g.fillStyle = hi;
  for (const [x, y, w] of [[-4, -7, 6], [-6, -6, 3], [-7, -4, 1]] as const) g.fillRect(c + x, c + y, w, 1);
  drawTextCentred(g, symbol, c + 0.5, c - 3, DARK_TEXT.has(symbol) ? INK : '#ffffff');
});

const atom = (ctx: Ctx, symbol: string, [x, y]: Point): void => ctx.drawImage(ball(symbol), x - R - 1, y - R - 1);

/** Directions for lone pairs: as far as possible from the bonds and from each other. */
function freeSides(taken: number[], n: number): number[] {
  const out: number[] = [];
  const apart = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (let k = 0; k < n; k++) {
    let best = 0;
    let far = -1;
    for (let s = 0; s < 16; s++) {
      const a = -Math.PI / 2 + (s * Math.PI) / 8;
      const gap = Math.min(...taken.map((t) => apart(a, t)), ...out.map((t) => apart(a, t)));
      if (gap > far + 0.01) [best, far] = [a, gap];
    }
    out.push(best);
  }
  return out;
}

function lonePairs(box: Paint, [x, y]: Point, bonds: number[], n: number, glow: boolean): void {
  // With one bond the three pairs sit square to it, as a Lewis structure is written.
  const sides = bonds.length === 1 && n <= 3 ? [Math.PI / 2, -Math.PI / 2, Math.PI].slice(0, n).map((d) => bonds[0]! + d) : freeSides(bonds.length ? bonds : [Math.PI / 2], n);
  for (const a of sides) {
    const [cx, cy] = [x + Math.cos(a) * (R + 4), y + Math.sin(a) * (R + 4)];
    for (const s of [-3, 3]) {
      const [px, py] = [Math.round(cx - Math.sin(a) * s), Math.round(cy + Math.cos(a) * s)];
      box(INK, px - 2, py - 1, 5, 3);
      box(INK, px - 1, py - 2, 3, 5);
      box(glow ? GOLD : '#fff6c8', px - 1, py - 1, 3, 3);
    }
  }
}

/** One bond: a line for each pair, a thin dotted line for none, a wedge toward us or dashes away from us. */
function bond(box: Paint, a: Point, b: Point, order: number, style: 'flat' | 'wedge' | 'back', glow: boolean): void {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const [nx, ny] = [-Math.sin(angle), Math.cos(angle)];
  const color = glow ? GOLD : '#fff6e0';
  if (order === 0) return stroke(box, glow ? GOLD : '#e9f3d2', a[0], a[1], b[0], b[1], 2, 3);
  if (style === 'wedge') {
    for (let s = -3; s <= 3; s += 1) stroke(box, INK, a[0], a[1], b[0] + nx * s, b[1] + ny * s, 3);
    for (let s = -2; s <= 2; s += 1) stroke(box, color, a[0], a[1], b[0] + nx * s, b[1] + ny * s, 1);
    return;
  }
  const lines = Array.from({ length: order }, (_, i) => (i - (order - 1) / 2) * 5);
  for (const d of lines) stroke(box, INK, a[0] + nx * d, a[1] + ny * d, b[0] + nx * d, b[1] + ny * d, 4, style === 'back' ? 3 : 0);
  for (const d of lines) stroke(box, color, a[0] + nx * d, a[1] + ny * d, b[0] + nx * d, b[1] + ny * d, 2, style === 'back' ? 3 : 0);
}

/** The arrow beside a bond, from the atom that loses the pull to the one that wins it. */
function arrow(box: Paint, from: Point, to: Point): void {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const flip = Math.cos(a) < -0.01 || (Math.abs(Math.cos(a)) <= 0.01 && Math.sin(a) > 0) ? 1 : -1; // always over the bond, or right of it
  const [nx, ny] = [-Math.sin(a) * 9 * flip, Math.cos(a) * 9 * flip];
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const p = (k: number): Point => [from[0] + Math.cos(a) * k + nx, from[1] + Math.sin(a) * k + ny];
  const [s, e] = [p(R - 1), p(len - R + 2)];
  for (const [color, size] of [[INK, 4], [GOLD, 2]] as const) {
    stroke(box, color, s[0], s[1], e[0], e[1], size);
    for (const t of [2.5, -2.5]) stroke(box, color, e[0], e[1], e[0] + Math.cos(a + t) * 5, e[1] + Math.sin(a + t) * 5, size);
  }
}

export interface Drawn {
  pairs: Built;
  /** Which way each bond pulls: 0 not at all, 1 to the outer atom, 2 to the center. */
  pulls?: readonly number[];
  /** What the stump he is at changes. */
  near?: Slot;
}

export function drawMolecule(ctx: Ctx, m: Molecule, at: Layout, { pairs, pulls, near }: Drawn): void {
  const box = painter(ctx);
  const angle = (a: Point, b: Point): number => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const solid = at.shape === 'tetrahedral' || at.shape === 'pyramidal';
  const last = m.outer.length - 1;
  // Dashed bonds point away from us, so they are drawn first.
  const order = at.outer.map((_, i) => i).sort((a, b) => b - a);
  for (const i of order) {
    const style = !solid || pairs.bonds[i] !== 1 ? 'flat' : i === last ? 'back' : i === last - 1 ? 'wedge' : 'flat';
    bond(box, at.center, at.outer[i]!, pairs.bonds[i]!, style, (near?.part === 'bond' || near?.part === 'pull') && near.i === i);
  }
  const ring = ([x, y]: Point): void => {
    for (const r of [R + 2, R + 3]) pixelRing(ctx, x, y, r, r === R + 2 ? GOLD : INK);
  };
  if (near?.part === 'center' || near?.part === 'lone') ring(at.center);
  if (near?.part === 'atom') ring(at.outer[near.i]!);
  lonePairs(box, at.center, at.outer.map((o) => angle(at.center, o)), pairs.lone, near?.part === 'center' || near?.part === 'lone');
  at.outer.forEach((o, i) => lonePairs(box, o, [angle(o, at.center)], pairs.outerLone[i]!, near?.part === 'atom' && near.i === i));
  atom(ctx, m.center, at.center);
  at.outer.forEach((o, i) => atom(ctx, m.outer[i]!, o));
  pulls?.forEach((p, i) => {
    if (p) arrow(box, p === 1 ? at.center : at.outer[i]!, p === 1 ? at.outer[i]! : at.center);
  });
}

/** The atoms counted so far in the names stage, as two rows. */
function clusters(ctx: Ctx, stumps: readonly number[], symbols: readonly string[], counts: readonly number[], floor: number): void {
  const { mid } = room(floor);
  symbols.forEach((s, k) => {
    const n = counts[k]!;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 5);
      const inRow = Math.min(5, n - row * 5);
      atom(ctx, s, [Math.round(stumps[k]! + ((i % 5) - (inRow - 1) / 2) * 21), mid + 4 + row * 21]);
    }
  });
}

// Play ------------------------------------------------------------------------------

function stump(box: Paint, x: number, floor: number, near: boolean, wide: number): void {
  const w = Math.min(26, wide);
  const l = x - w / 2;
  box(INK, l - 1, floor - 8, w + 2, 9);
  box('#7a5236', l, floor - 6, w, 7);
  box('#9c6e48', l, floor - 6, 2, 7);
  box(near ? GOLD : '#e6c48e', l, floor - 8, w, 3);
  box(near ? '#c97f1a' : '#b98d5a', l + w / 2 - 2, floor - 7, 4, 1);
  if (near) for (const y of [15, 11]) box(GOLD, x - (y === 15 ? 3 : 1), floor - y, y === 15 ? 6 : 2, 3);
}

const burr = (): HTMLCanvasElement => sprite('burr', 15, 15, (set) => {
  for (let y = -7; y <= 7; y++) {
    for (let x = -7; x <= 7; x++) {
      const d = Math.hypot(x, y);
      const spike = Math.cos(Math.atan2(y, x) * 8) * 1.5;
      if (d < 5.2 + spike) set(x + 7, y + 7, d > 4.2 + spike ? INK : x + y < -3 ? '#d7f08a' : (x * 3 + y * 5) % 4 === 0 ? '#5a7d2c' : '#8fb84a');
    }
  }
});

export interface ForestLook extends Look {
  target: ForestTarget;
  /** How far the branches have bent into the shape that is set, 0 to 1. */
  bend: number;
}

export function drawForestArena(ctx: Ctx, sim: ForestSim, look: ForestLook): void {
  const { w, h, floorY, vals, slots } = sim;
  const { target: t } = look;
  const box = painter(ctx);
  const me = Math.round(sim.x + PLAYER.w / 2);
  ctx.imageSmoothingEnabled = false;
  drawForest(ctx, w, h, look.calm ? 0 : me / w - 0.5, look.cheer ? 0 : sim.day);
  const near = look.cheer ? undefined : slots[sim.near];

  if (t.kind === 'covalentNames') clusters(ctx, sim.stumps, [t.cmp.a, t.cmp.b], look.cheer ? [t.cmp.n, t.cmp.m] : vals, floorY);
  else {
    const m = t.mol;
    const given: Built = { lone: m.lone, outerLone: [...m.outerLone], bonds: [...m.bonds] };
    const shape = t.kind === 'lewis' ? null : t.kind === 'polarity' ? shapeOf(m) : SHAPES[vals[2]! - 1] ?? null;
    drawMolecule(ctx, m, layoutOf(m, shape, w, floorY, t.kind === 'shapes' ? look.bend : 1), {
      pairs: t.kind === 'lewis' ? built(m, vals) : given,
      ...(t.kind === 'polarity' ? { pulls: vals.slice(0, m.outer.length) } : {}),
      ...(near ? { near } : {}),
    });
  }
  const gap = sim.stumps.length > 1 ? sim.stumps[1]! - sim.stumps[0]! : 40;
  sim.stumps.forEach((x, i) => stump(box, x, floorY, !look.cheer && i === sim.near, gap - 8));
  if (look.cheer) {
    // Blossom in the leaves.
    const rng = seeded(77);
    for (let i = 0; i < w / 7; i++) {
      const [x, y] = [rng() * w, 3 + rng() * 20];
      if (Math.floor(look.time * 3 + i) % 5 || look.calm) box(i % 2 ? '#ffd0e4' : '#fff6c8', x, y, 3, 3);
    }
  }

  const flap = Math.floor(look.time * 5) % 2;
  ctx.drawImage(gremlin(flap, sim.sinceDrop < 0.3), Math.round(sim.gremlinX - 24), Math.round(look.calm ? 0 : Math.sin(look.time * 4) * 2) - 4);
  const hop = look.cheer && !look.calm ? Math.abs(Math.sin(look.time * 9)) * 7 : 0;
  drawLouie(ctx, look.louie.x, floorY + 1 - hop, look.louie.facing, look.cheer ? 'bark' : look.louie.pose(look.time));
  for (const b of sim.burrs) ctx.drawImage(burr(), Math.round(b.x - 7), Math.round(b.y - 7));

  if (sim.judge.overload) drawPad(ctx, sim.judge.overload.x, floorY, look.time);
  const pose: Pose = look.cheer ? 'thumb'
    : sim.hurt > 0 ? 'hit'
    : sim.placing > 0 ? 'rise'
    : sim.running ? (`run${Math.floor(sim.ticks / 6) % 4}` as Pose)
    : Math.floor(look.time * 1.6) % 2 ? 'idle1' : 'idle0';
  const lift = sim.placing > 0 && !look.calm ? 4 : 0;
  ctx.globalAlpha = sim.safe > 0 && sim.hurt === 0 ? 0.6 : 1;
  drawZorn(ctx, me, floorY - lift, sim.facing, pose, look.coat, look.goggles);
  ctx.globalAlpha = 1;
  if (sim.judge.overload) drawSurge(ctx, me, floorY, w, sim.judge.overload, look.time);
  drawPops(ctx, look, w);
}

/** The picture on the menu. */
export function drawForestScene(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void {
  ctx.imageSmoothingEnabled = false;
  drawForest(ctx, w, h, 0, 0.3);
  const floor = h - FLOOR;
  const half = w < 240 ? w : w * 0.5; // the words cover the right half on wide screens
  const water = target('shapes', 'H2O');
  if (water.kind === 'shapes') {
    const m = water.mol;
    const [cx, cy, r] = [Math.round(half * 0.66), Math.round(floor * 0.42), Math.min(40, floor * 0.34)];
    const outer = SPOTS.bent.map(([x, y]): Point => [Math.round(cx + x * r), Math.round(cy + y * r)]);
    drawMolecule(ctx, m, { center: [cx, cy], outer, shape: 'bent' }, { pairs: { lone: 2, outerLone: [0, 0], bonds: [1, 1] } });
  }
  ctx.drawImage(gremlin(0, true), Math.round(half * 0.3 - 24), 6);
  drawZorn(ctx, half * 0.14, floor + 2, 1, 'thumb', look.coat, look.goggles);
  drawLouie(ctx, half * 0.14 + LOUIE_FOLLOW_GAP, floor + 3, 1, 'bark');
}
