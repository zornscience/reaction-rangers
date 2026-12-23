// Canvas artwork: illustrated native-resolution character atlases and scenery,
// with procedural fallbacks and interactive chemistry objects drawn in logical pixels.
// Nothing is smoothed: the canvas is the size of the arena, and the page enlarges it.

import arcadeUrl from './assets/zorn-arcade.png';
import gremlinUrl from './assets/gremlin-arcade.png';
import { loadImage, loadScenery } from './scenery.ts';
import sheetUrl from './assets/zorn-sheet-60.png';
import { INK, blank, drawBackdrop, drawFloor, drawPedestal, pixelDisc, pixelRing } from './backdrop.ts';
import { levels, type Counts, type Particle } from './chem.ts';
import { drawTextCentred, textWidth } from './font.ts';
import { drawLouie, louieSprite, loadLouieArt, LOUIE_FOLLOW_GAP, type Louie, type LouiePose } from './louie.ts';
import { COATS } from './progress.ts';
import { FLOOR, PAD_W, PLAYER, dropRadius, seeded, type Sim } from './sim.ts';

export type Ctx = CanvasRenderingContext2D;

export const PARTICLE_COLORS: Record<Particle, { base: string; hi: string; lo: string }> = {
  p: { base: '#f0483e', hi: '#ffb3a3', lo: '#a31f2a' },
  n: { base: '#a9b4c6', hi: '#f3f7ff', lo: '#66728a' },
  e: { base: '#33b6ff', hi: '#d3f3ff', lo: '#1467b8' },
};

// Mr. Zorn ------------------------------------------------------------------

const TILE = { w: 96, h: 80, x: 48, y: 70 }; // tile size, and where his feet are in it
export type Pose = 'idle0' | 'idle1' | 'run0' | 'run1' | 'run2' | 'run3' | 'rise' | 'fall' | 'hit' | 'thumb';
/** Tile position in the sheet, then his head: left and right columns and the row of his eyes. */
const POSES: Record<Pose, readonly [number, number, number, number, number]> = {
  idle0: [0, 0, 38, 54, 19],
  idle1: [1, 0, 38, 54, 20],
  run0: [2, 0, 46, 63, 21],
  run1: [3, 0, 48, 65, 22],
  run2: [0, 1, 46, 63, 21],
  run3: [1, 1, 47, 63, 22],
  rise: [2, 1, 45, 62, 20],
  fall: [3, 1, 41, 57, 21],
  hit: [0, 2, 25, 42, 19],
  thumb: [1, 2, 38, 55, 19],
};

let sheet: HTMLImageElement | null = null;
const coats = new Map<string, HTMLCanvasElement>();

let arcade: HTMLImageElement | null = null;
let gremlinAtlas: HTMLImageElement | null = null;
const arcadeLooks = new Map<string, HTMLCanvasElement>();

export async function loadArt(): Promise<void> {
  const [original, illustration, enemy] = await Promise.all([loadImage(sheetUrl), loadImage(arcadeUrl), loadImage(gremlinUrl), loadLouieArt(), loadScenery()]);
  sheet = original;
  arcade = illustration;
  gremlinAtlas = enemy;
}

/** Recolor only pale lab coat fabric below the face. The reference-based
 * face stays unobstructed. */
function arcadeSheet(coat: string): HTMLCanvasElement | null {
  if (!arcade) return null;
  const key = coat;
  const old = arcadeLooks.get(key);
  if (old) return old;
  const ctx = blank(arcade.width, arcade.height);
  ctx.drawImage(arcade, 0, 0);
  const dye = COATS.find((g) => g.id === coat)?.colors[0] ?? '#ffffff';
  const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [dr, dg, db] = rgb(dye) as [number, number, number];
  for (const [tx, ty] of Object.values(POSES)) {
    const image = ctx.getImageData(tx * TILE.w, ty * TILE.h, TILE.w, TILE.h);
    const data = image.data;
    let top = TILE.h;
    for (let y = 0; y < TILE.h; y++) for (let x = 0; x < TILE.w; x++) if (data[(y * TILE.w + x) * 4 + 3]) top = Math.min(top, y);
    for (let y = top; y < TILE.y; y++) for (let x = 0; x < TILE.w; x++) {
      const k = (y * TILE.w + x) * 4;
      if (!data[k + 3]) continue;
      const [r, g, b] = [data[k]!, data[k + 1]!, data[k + 2]!];
      const min = Math.min(r, g, b), max = Math.max(r, g, b);
      if (coat !== 'white' && y > top + 19 && min >= 120 && max - min <= 48) {
        data[k] = r * dr / 255; data[k + 1] = g * dg / 255; data[k + 2] = b * db / 255;
      }
    }
    ctx.putImageData(image, tx * TILE.w, ty * TILE.h);
  }
  arcadeLooks.set(key, ctx.canvas);
  return ctx.canvas;
}

// Dark navy polo, as in Nick's reference. Reserve the brightest blue for
// the light-catching collar; the rest reads as navy against the lab coat.
const SHIRT = { light: [72, 97, 141], base: [43, 63, 99], shade: [30, 40, 67], edge: [24, 26, 46] } as const;

/**
 * The pose sheet redressed in a navy polo and the chosen lab coat.
 * Replace the heads with a consistent hand-pixelled likeness, and make the
 * source's translucent fringe fully opaque or transparent for crisp pixels.
 */
function coatSheet(id: string): HTMLCanvasElement | null {
  if (!sheet) return null;
  let c = coats.get(id);
  if (c) return c;
  const g = blank(sheet.width, sheet.height);
  g.drawImage(sheet, 0, 0);
  const dye = COATS.find((k) => k.id === id)?.colors[0] ?? '#ffffff';
  const [dr, dg, db] = [1, 3, 5].map((i) => parseInt(dye.slice(i, i + 2), 16) / 255) as [number, number, number];
  for (const [tx, ty, lo, hi, eye] of Object.values(POSES)) {
    const image = g.getImageData(tx * TILE.w, ty * TILE.h, TILE.w, TILE.h);
    const px = image.data;
    const paint = (i: number, [r, gr, b]: readonly [number, number, number]): void => {
      px[i] = r;
      px[i + 1] = gr;
      px[i + 2] = b;
    };
    for (let y = 0; y < TILE.h; y++) {
      for (let x = 0; x < TILE.w; x++) {
        const i = (y * TILE.w + x) * 4;
        if (y < eye + 9 && x >= lo - 1 && x <= hi + 1) px[i + 3] = 0;
        if (px[i + 3]! < 128) {
          px[i + 3] = 0;
          continue;
        }
        px[i + 3] = 255;
        const [r, gr, b] = [px[i]!, px[i + 1]!, px[i + 2]!];
        if (b > r + 22 && b > gr + 12) paint(i, b < 90 ? SHIRT.edge : b < 145 ? SHIRT.shade : b < 205 ? SHIRT.base : SHIRT.light);
        else if (r > 120 && r - b > 45) paint(i, [r * 0.98, Math.min(255, gr * 1.08), Math.min(255, b * 1.15)]); // hands, to match his face
        // White cloth is the only pale grey below his head.
        else if (y > eye + 7 && y < 57 && Math.min(r, gr, b) >= 120 && Math.max(r, gr, b) - Math.min(r, gr, b) <= 48) paint(i, [r * dr, gr * dg, b * db]);
      }
    }
    g.putImageData(image, tx * TILE.w, ty * TILE.h);
  }
  c = g.canvas;
  coats.set(id, c);
  return c;
}

/**
 * Three-quarter facing right, on the body's original 1:1 pixel grid.
 * A broad shaved scalp, blue-grey eyes, straight nose, and separate
 * light-brown moustache and chin goatee are taken from the headshot.
 * No eyewear: keep his natural brows, eyes and goatee visible.
 * Row 12 lines up with the pose sheet's eyes.
 */
const HEAD = [
  '.......sssss........',
  '.....sSSSSSsss......',
  '....sSSSSSSSsss.....',
  '...sSSSSSSSSssss....',
  '..dsSSSSSSSsssss....',
  '..dsSSSSSSsssssss...',
  '..ddsssssssssssss...',
  '..ddsssssssssssss...',
  '..dsssssssssdsdss...',
  '..dbbbsssbbbsddss...',
  '..dsssssssssssss...',
  '.dsssssssSssssss....',
  'sddsswiPsswiPsss....',
  'sddsssssssSsssss....',
  '.dsssssssSSsssss....',
  '..dsssssdssSsss.....',
  '..dssssssddsssds....',
  '...dssmmmmssmmmss...',
  '...ddsmmbbbmmbms....',
  '....ddssuUUusss.....',
  '....ddssmbbbmss.....',
  '.....ddmbbbmds......',
  '.....ddssss.........',
  '.....ddssss.........',
  '......dsss..........',
];
const OUCH = [
  '...dssmmssssmms.....',
  '...ddsmkwwkkms......',
  '....ddskkkks........',
  '....ddssmbms........',
  '.....ddmbbbm........',
];
const SKIN: Record<string, string> = {
  s: '#dea58b', S: '#f7cdb4', d: '#b97763', b: '#765047', m: '#987361',
  k: INK, w: '#f9e9d9', u: '#a76a5f', U: '#e6a392', i: '#9dc7d5', P: '#293549',
};

function head(hurt: boolean): HTMLCanvasElement {
  return sprite(`head${hurt}`, 22, HEAD.length + 2, (set) => {
    const colors = SKIN;
    const rows = hurt ? [...HEAD.slice(0, 17), ...OUCH, ...HEAD.slice(22)] : HEAD;
    const each = (draw: (x: number, y: number, ch: string) => void): void => rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch !== '.') draw(x + 1, y + 1, ch);
    }));
    each((x, y) => {
      if (y < 23) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) set(x + dx, y + dy, INK);
    });
    each((x, y, ch) => set(x, y, colors[ch]!));
  });
}

/** Draw Mr. Zorn with the middle of his feet at x, y. */
export function drawZorn(ctx: Ctx, x: number, y: number, facing: -1 | 1, pose: Pose, coat: string, _legacyGoggles: string): void {
  const [tx, ty, lo, , eye] = POSES[pose];
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing, 1);
  ctx.translate(-TILE.x, -TILE.y);
  const illustrated = arcadeSheet(coat);
  if (illustrated) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(illustrated, tx * TILE.w, ty * TILE.h, TILE.w, TILE.h, 0, 0, TILE.w, TILE.h);
    ctx.restore();
    return;
  }
  const art = coatSheet(coat);
  if (art) ctx.drawImage(art, tx * TILE.w, ty * TILE.h, TILE.w, TILE.h, 0, 0, TILE.w, TILE.h);
  else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(38, 30, 20, 40);
  }
  ctx.drawImage(head(pose === 'hit'), lo - 2, eye - 14);
  ctx.restore();
}

// Small pixel sprites -------------------------------------------------------

const cache = new Map<string, HTMLCanvasElement>();
export function sprite(key: string, w: number, h: number, paint: (set: (x: number, y: number, c: string) => void, g: Ctx) => void): HTMLCanvasElement {
  let c = cache.get(key);
  if (!c) {
    const g = blank(w, h);
    paint((x, y, color) => {
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    }, g);
    c = g.canvas;
    cache.set(key, c);
  }
  return c;
}

/** Protons are round with a plus, neutrons are hexagons with a 0 for no charge, electrons are diamonds with a minus. */
function particle(type: Particle, r: number): HTMLCanvasElement {
  const size = r * 2 + 3;
  return sprite(`${type}${r}`, size, size, (set, g) => {
    const c = PARTICLE_COLORS[type];
    const m = r + 1;
    const dist = (x: number, y: number): number => {
      const [ax, ay] = [Math.abs(x), Math.abs(y)];
      if (type === 'p') return Math.hypot(ax, ay);
      if (type === 'n') return Math.max(ay * 1.08, ax * 0.9 + ay * 0.52);
      return (ax + ay) * 0.8;
    };
    for (let y = -m; y <= m; y++) {
      for (let x = -m; x <= m; x++) {
        const d = dist(x, y);
        if (d > r + 0.6) continue;
        const lit = dist(x + r * 0.3, y + r * 0.35);
        set(x + m, y + m, d > r - 1 ? INK : d > r - 2.2 ? '#ffffff' : lit < r * 0.5 ? c.hi : lit > r * 1.05 ? c.lo : c.base);
      }
    }
    g.fillStyle = INK;
    const a = type === 'e' ? 3 : 4;
    if (type === 'n') drawTextCentred(g, 'O', m + 0.5, m - 3, INK);
    else {
      g.fillRect(m - a, m - 1, a * 2 + 1, 3);
      if (type === 'p') g.fillRect(m - 1, m - a, 3, a * 2 + 1);
    }
  });
}

function drawParticle(ctx: Ctx, type: Particle, n: number, x: number, y: number): void {
  const r = dropRadius({ type, n });
  const s = particle(type, r);
  ctx.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height / 2));
  if (n > 1) {
    const text = `×${n}`;
    const w = textWidth(text, 1) + 6;
    const left = Math.round(x + r - 5);
    const top = Math.round(y + r - 7);
    ctx.fillStyle = INK;
    ctx.fillRect(left, top, w, 11);
    ctx.fillStyle = '#ffe14d';
    ctx.fillRect(left + 1, top + 1, w - 2, 9);
    drawTextCentred(ctx, text, left + w / 2, top + 2, INK);
  }
}

/** The Entropy Gremlin: a lopsided tangle of fur. `throwing` opens its hands. */
export function gremlin(frame: number, throwing: boolean): HTMLCanvasElement {
  if (gremlinAtlas) {
    const cell = (throwing ? 2 : 0) + (frame & 1);
    return sprite(`gremlin-art-${cell}`, 48, 40, (_set, g) => {
      g.drawImage(gremlinAtlas!, cell * 48, 0, 48, 40, 0, 0, 48, 40);
    });
  }
  return sprite(`gremlin${frame}${throwing}`, 48, 40, (set) => {
    const rng = seeded(11);
    const grid = new Map<number, string>();
    const at = (x: number, y: number, c: string): void => {
      if (x >= 1 && x < 47 && y >= 1 && y < 39) grid.set(y * 48 + x, c);
    };
    const oval = (cx: number, cy: number, rx: number, ry: number, c: string): void => {
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
          if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) at(x, y, c);
    };
    const line = (x0: number, y0: number, x1: number, y1: number, c: string, t = 2): void => {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
      for (let i = 0; i <= n; i++)
        for (let k = 0; k < t; k++) {
          at(Math.round(x0 + ((x1 - x0) * i) / n) + k, Math.round(y0 + ((y1 - y0) * i) / n), c);
          at(Math.round(x0 + ((x1 - x0) * i) / n) + k, Math.round(y0 + ((y1 - y0) * i) / n) + 1, c);
        }
    };
    const [fur, dark, pale] = ['#38c793', '#166859', '#a4f5cf'];
    // Fixed silhouette so the tufts don't flicker every frame.
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2 + rng() * 0.3;
      const len = 14 + rng() * 5;
      line(23, 19, Math.round(23 + Math.cos(a) * len), Math.round(19 + Math.sin(a) * len * 0.85), i % 3 === 0 ? dark : fur);
    }
    oval(23, 20, 13, 12, dark);
    oval(22, 18, 12, 10, fur);
    oval(18, 11, 7, 3, '#66e3ac');
    oval(24, 24, 8, 5, pale);
    // A handful of clustered fur highlights, matching the other sprites.
    line(10, 15, 13, 12, '#66e3ac', 1);
    line(27, 8, 31, 10, '#66e3ac', 1);
    line(30, 26, 33, 23, '#249780', 1);
    // Arms
    const reach = throwing ? 36 : 30;
    line(13, 22, 6, reach, dark);
    line(33, 22, 40, reach, dark);
    // One big eye, one small
    oval(18, 16, 5.4, 5.8, '#ffffff');
    oval(29, 17, 3.6, 3.8, '#ffffff');
    oval(19 + frame, 18, 2.2, 2.6, INK);
    oval(29 + frame, 18, 1.5, 1.9, INK);
    line(12, 9, 21, 12, dark);
    line(27, 13, 33, 11, dark);
    // A grin with uneven teeth
    for (let x = 17; x <= 31; x++) {
      const y = 25 + Math.round(Math.sin(((x - 17) / 14) * Math.PI) * 2);
      at(x, y, INK);
      at(x, y + 1, x % 4 === 1 ? '#ffffff' : INK);
      if (x > 19 && x < 29) at(x, y + 2, INK);
    }
    for (const key of grid.keys()) {
      const [x, y] = [key % 48, Math.floor(key / 48)];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
        if (!grid.has((y + dy) * 48 + x + dx)) set(x + dx, y + dy, INK);
    }
    for (const [key, c] of grid) set(key % 48, Math.floor(key / 48), c);
  });
}

export function spark(frame: number): HTMLCanvasElement {
  return sprite(`spark${frame}`, 21, 21, (_set, g) => {
    const rng = seeded(40 + frame);
    const star = (r: number, inner: number, c: string): void => {
      g.fillStyle = c;
      for (let y = 0; y < 21; y++)
        for (let x = 0; x < 21; x++) {
          const a = Math.atan2(y - 10, x - 10) + frame * 0.5;
          const edge = inner + (r - inner) * Math.abs(Math.cos(a * 3)) ** 3;
          if (Math.hypot(x - 10, y - 10) <= edge) g.fillRect(x, y, 1, 1);
        }
    };
    star(10.4, 5.6, INK);
    star(9, 4.4, '#ffd21f');
    star(5.4, 2.6, '#ffffff');
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i++) g.fillRect(Math.floor(rng() * 20), Math.floor(rng() * 20), 1, 1);
  });
}

// The atom ------------------------------------------------------------------

/** The round steel chamber the atom is built in. */
function chamber(r: number): HTMLCanvasElement {
  const size = r * 2 + 13;
  return sprite(`chamber${r}`, size, size, (set, g) => {
    const m = r + 6;
    const steel = ['#e4e9ff', '#a9b3e0', '#6f79b8', '#454c8a', '#2b2f61'];
    for (let y = -m; y <= m; y++) {
      for (let x = -m; x <= m; x++) {
        const d = Math.hypot(x, y);
        if (d > r + 5.5 || d < r - 0.5) continue;
        // Lit from the upper left, in five steps.
        const lit = (x + y) / (d * 1.4143);
        set(x + m, y + m, d > r + 4.5 || d < r + 0.5 ? INK : steel[Math.max(0, Math.min(4, Math.round(2 + lit * 2.4)))]!);
      }
    }
    pixelDisc(g, m, m, r - 1, '#0c0a26');
    const rng = seeded(3);
    for (let i = 0; i < r / 2; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * (r - 5);
      set(Math.round(m + Math.cos(a) * d), Math.round(m + Math.sin(a) * d), i % 3 ? '#2c2a66' : '#4a4a9a');
    }
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * (Math.PI / 4);
      const [x, y] = [Math.round(m + Math.cos(a) * (r + 2.5)), Math.round(m + Math.sin(a) * (r + 2.5))];
      g.fillStyle = INK;
      g.fillRect(x - 1, y - 1, 3, 3);
      set(x - 1, y - 1, '#ffffff');
    }
  });
}

/** A shaded ball for the nucleus. */
function ball(type: 'p' | 'n', r: number): HTMLCanvasElement {
  const size = r * 2 + 3;
  return sprite(`ball${type}${r}`, size, size, (set) => {
    const c = PARTICLE_COLORS[type];
    const m = r + 1;
    for (let y = -m; y <= m; y++) {
      for (let x = -m; x <= m; x++) {
        const d = Math.hypot(x, y);
        if (d > r + 1.1) continue;
        const lit = Math.hypot(x + r * 0.4, y + r * 0.4);
        set(x + m, y + m, d > r + 0.3 ? INK : lit < r * 0.45 ? c.hi : lit > r * 1.05 ? c.lo : c.base);
      }
    }
  });
}

const ELECTRON = ['..#..', '.#h#.', '#hbb#', '.#b#.', '..#..'];
const electron = (): HTMLCanvasElement => sprite('electron', 7, 7, (set) => {
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) + Math.abs(y) <= 3) set(x + 3, y + 3, INK);
  ELECTRON.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '.') set(x + 1, y + 1, c === 'h' ? '#ffffff' : c === 'b' ? PARTICLE_COLORS.e.hi : PARTICLE_COLORS.e.base);
  }));
});

/** The atom so far, behind the action: a packed nucleus and electrons in energy levels. */
export function drawAtom(ctx: Ctx, counts: Counts, x: number, y: number, t: number, size = 1): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  const rings = [26, 38, 50, 62].map((r) => Math.round(r * size));
  const shell = chamber(Math.round(69 * size));
  ctx.drawImage(shell, cx - (shell.width - 1) / 2, cy - (shell.height - 1) / 2);
  levels(counts.e).forEach((n, level) => {
    const r = rings[level]!;
    pixelRing(ctx, cx, cy, r, '#3f62b8');
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2 + (t * (level % 2 ? -0.5 : 0.5)) / (level + 1);
      ctx.drawImage(electron(), Math.round(cx + Math.cos(a) * r) - 3, Math.round(cy + Math.sin(a) * r) - 3);
    }
  });
  // Protons and neutrons mixed evenly through a sunflower spiral.
  const total = counts.p + counts.n;
  const step = Math.min(4.7, 21 / Math.sqrt(Math.max(total, 1))) * size;
  const r = Math.max(2, Math.round(step * 0.9));
  let owed = 0;
  for (let i = 0; i < total; i++) {
    owed += counts.p;
    const isP = owed * 2 >= total;
    if (isP) owed -= total;
    const a = i * 2.39996;
    const d = step * Math.sqrt(i + (total > 1 ? 0.35 : 0));
    const b = ball(isP ? 'p' : 'n', r);
    ctx.drawImage(b, Math.round(cx + Math.cos(a) * d) - r - 1, Math.round(cy + Math.sin(a) * d) - r - 1);
  }
}

// Pop-ups and flying bits ---------------------------------------------------

export interface Pop {
  text: string;
  color: string;
  x: number;
  y: number;
  age: number;
}

export interface Look {
  coat: string;
  goggles: string;
  /** Seconds, for idle motion. Held at 0 when the player prefers less motion. */
  time: number;
  calm: boolean;
  pops: readonly Pop[];
  bursts?: readonly Burst[];
  /** The pose after a correct check. */
  cheer: boolean;
  louie: Louie;
}

export function drawArena(ctx: Ctx, sim: Sim, look: Look): void {
  const { w, h } = sim;
  ctx.imageSmoothingEnabled = false;
  // The lab slides a little against the sky as he runs.
  drawBackdrop(ctx, w, h, look.calm ? 0 : (sim.x + PLAYER.w / 2) / w - 0.5);
  drawPedestal(ctx, w / 2, sim.floorY - 60, sim.floorY);
  drawFloor(ctx, w, h);
  drawAtom(ctx, sim.counts, w / 2, (sim.floorY + 40) / 2 - 6, look.time);

  const flap = Math.floor(look.time * 5) % 2;
  const g = gremlin(flap, sim.sinceDrop < 0.22);
  ctx.drawImage(g, Math.round(sim.gremlinX - 24), Math.round(2 + (look.calm ? 0 : Math.sin(look.time * 4) * 2)));

  // Louie stays behind everything that can be caught or touched.
  const hop = look.cheer && !look.calm ? Math.abs(Math.sin(look.time * 9)) * 7 : 0;
  drawLouie(ctx, look.louie.x, sim.floorY + 1 - hop, look.louie.facing, look.cheer ? 'bark' : look.louie.pose(look.time));

  if (sim.overload) drawPad(ctx, sim.overload.x, sim.floorY, look.time);
  for (const d of sim.drops) drawParticle(ctx, d.type, d.n, d.x, d.y);
  for (const s of sim.sparks) ctx.drawImage(spark(look.calm ? 0 : Math.floor(look.time * 12) % 4), Math.round(s.x - 10), Math.round(s.y - 10));

  const run = Math.floor(sim.ticks / 6) % 4;
  const pose: Pose = look.cheer ? 'thumb'
    : sim.hurt > 0 && !sim.locked ? 'hit'
    : !sim.onFloor ? (sim.vy < 0 ? 'rise' : 'fall')
    : sim.running ? (`run${run}` as Pose)
    : Math.floor(look.time * 1.6) % 2 ? 'idle1' : 'idle0';
  // He fades in and out while a spark cannot hit him again. No fast flashing.
  ctx.globalAlpha = sim.safe > 0 && sim.hurt === 0 && !sim.locked ? 0.6 : 1;
  drawZorn(ctx, sim.x + PLAYER.w / 2, sim.y + PLAYER.h, sim.facing, pose, look.coat, look.goggles);
  ctx.globalAlpha = 1;
  if (sim.overload) drawOverload(ctx, sim, sim.overload, look.time);
  drawPops(ctx, look, w);
}

/** The clearing pad: a lit plate on the floor under a bouncing arrow. */
export function drawPad(ctx: Ctx, x: number, floor: number, time: number): void {
  const cx = Math.round(x);
  ctx.fillStyle = '#35e0b0';
  ctx.globalAlpha = 0.22;
  ctx.fillRect(cx - PAD_W / 2, floor - 78, PAD_W, 78);
  ctx.globalAlpha = 1;
  ctx.fillRect(cx - PAD_W / 2, floor - 3, PAD_W, 5);
  ctx.fillStyle = INK;
  ctx.fillRect(cx - PAD_W / 2, floor + 2, PAD_W, 2);
  const top = floor - 104 + Math.round(Math.sin(time * 6) * 3);
  for (const [color, grow] of [[INK, 1], ['#ffe14d', 0]] as const) {
    ctx.fillStyle = color;
    ctx.fillRect(cx - 4 - grow, top - grow, 8 + grow * 2, 10 + grow);
    for (let i = 0; i < 10; i++) ctx.fillRect(cx - 10 + i - grow, top + 10 + i, 20 - i * 2 + grow * 2, 1 + grow);
  }
}

/** The extra kind of particle circles Mr. Zorn, over a bar of the time that is left. */
function drawOverload(ctx: Ctx, sim: Sim, o: NonNullable<Sim['overload']>, time: number): void {
  const cx = sim.x + PLAYER.w / 2;
  for (let i = 0; i < 3; i++) {
    const a = time * 5 + (i * Math.PI * 2) / 3;
    drawParticle(ctx, o.type, 1, cx + Math.cos(a) * 27, sim.y + 28 + Math.sin(a) * 15);
  }
  drawFuse(ctx, cx, sim.y - 16, sim.w, o);
}

/** The bar of time that is left, over Mr. Zorn's head. */
function drawFuse(ctx: Ctx, cx: number, y: number, w: number, o: { left: number; total: number }): void {
  const left = Math.round(Math.max(0, Math.min(w - 46, cx - 23)));
  const top = Math.round(y);
  ctx.fillStyle = INK;
  ctx.fillRect(left, top, 46, 8);
  ctx.fillStyle = '#ff7a80';
  ctx.fillRect(left + 2, top + 2, Math.round((42 * Math.max(0, o.left)) / o.total), 4);
}

/** An overload in a world where pieces are counted: sparks circle him over the bar of time. */
export function drawSurge(ctx: Ctx, cx: number, floor: number, w: number, o: { left: number; total: number }, time: number): void {
  for (let i = 0; i < 3; i++) {
    const a = time * 5 + (i * Math.PI * 2) / 3;
    ctx.drawImage(spark(Math.floor(time * 12 + i) % 4), Math.round(cx + Math.cos(a) * 27 - 10), Math.round(floor - PLAYER.h + 28 + Math.sin(a) * 15 - 10));
  }
  drawFuse(ctx, cx, floor - PLAYER.h - 16, w, o);
}

/** Bits thrown up by something right. They fade as they fly. */
export interface Burst {
  x: number;
  y: number;
  color: string;
  /** Seconds since it began, and how many bits it has. */
  age: number;
  n: number;
}

export const BURST_SECONDS = 0.7;

export function drawBursts(ctx: Ctx, bursts: readonly Burst[]): void {
  for (const b of bursts) {
    const t = b.age / BURST_SECONDS;
    ctx.globalAlpha = Math.max(0, 1 - t);
    for (let i = 0; i < b.n; i++) {
      const a = (i / b.n) * Math.PI * 2 + b.x;
      const far = (14 + (i % 3) * 9) * (1 - (1 - t) ** 2);
      const size = i % 2 ? 2 : 3;
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : b.color;
      ctx.fillRect(Math.round(b.x + Math.cos(a) * far), Math.round(b.y + Math.sin(a) * far + t * t * 22), size, size);
    }
    ctx.globalAlpha = 1;
  }
}

/** Short words that rise from where something happened. */
export function drawPops(ctx: Ctx, look: Pick<Look, 'pops' | 'bursts' | 'calm'>, w: number): void {
  drawBursts(ctx, look.bursts ?? []);
  for (const p of look.pops) {
    const half = textWidth(p.text) / 2 + 4;
    const x = Math.max(half, Math.min(w - half, p.x));
    const y = Math.round(p.y - (look.calm ? 14 : 14 + p.age * 26));
    ctx.globalAlpha = Math.min(1, (1.1 - p.age) * 3);
    ctx.fillStyle = INK;
    ctx.fillRect(Math.round(x - half), y - 3, Math.round(half * 2), 13);
    drawTextCentred(ctx, p.text, x, y, p.color);
    ctx.globalAlpha = 1;
  }
}

/** The picture on the main menu: Mr. Zorn, the Gremlin and a shower of particles. */
export function drawMenuScene(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void {
  ctx.imageSmoothingEnabled = false;
  drawBackdrop(ctx, w, h, 0);
  const floor = h - FLOOR;
  const half = w < 240 ? w : w * 0.5; // the words cover the right half on wide screens
  const atom = half * 0.48;
  drawPedestal(ctx, atom, floor * 0.7, floor);
  drawFloor(ctx, w, h);
  drawAtom(ctx, { p: 6, n: 6, e: 6 }, atom, floor * 0.5, 0.6, Math.min(0.52, floor / 170));
  ctx.drawImage(gremlin(0, true), Math.round(half - 49), 8);
  const bits: [Particle, number, number, number][] = [['n', 1, 0.75, 0.62], ['p', 1, 0.84, 0.8], ['e', 1, 0.94, 0.62]];
  for (const [type, n, x, y] of bits) drawParticle(ctx, type, n, x * half, y * floor);
  drawZorn(ctx, half * 0.13, floor + 2, 1, 'thumb', look.coat, look.goggles);
  drawLouie(ctx, half * 0.13 + LOUIE_FOLLOW_GAP, floor + 3, 1, 'bark');
}

/** A particle as an image address, so the page shows the same picture as the arena. */
export const particleImage = (type: Particle): string => particle(type, 11).toDataURL();

/** Louie as an image address, for the cards. */
export const louieImage = (pose: LouiePose): string => louieSprite(pose).toDataURL();

/** Mr. Zorn alone, for the locker. */
export function drawPortrait(ctx: Ctx, look: Pick<Look, 'coat' | 'goggles'>): void {
  const { width, height } = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = false;
  const s = Math.floor(height / 68);
  ctx.setTransform(s, 0, 0, s, width / 2, height - s);
  drawZorn(ctx, 0, 0, 1, 'idle0', look.coat, look.goggles);
}
