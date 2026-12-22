// Everything drawn on the canvas. Mr. Zorn is the sprite sheet from ZornScience:
// The Video Game; the Gremlin, the particles, the sparks and the lab are drawn
// here, one art pixel per logical pixel, so they sit at the same scale as he does.

import sheetUrl from './assets/zorn-sheet-60.png';
import { ELEMENTS, levels, type Counts, type Particle } from './chem.ts';
import { drawTextCentred, textWidth } from './font.ts';
import { COATS, GOGGLES } from './progress.ts';
import { FLOOR, PLAYER, dropRadius, seeded, type Sim } from './sim.ts';

export type Ctx = CanvasRenderingContext2D;

export const PARTICLE_COLORS: Record<Particle, { base: string; hi: string; lo: string }> = {
  p: { base: '#f0483e', hi: '#ffb3a3', lo: '#a31f2a' },
  n: { base: '#a9b4c6', hi: '#f3f7ff', lo: '#66728a' },
  e: { base: '#33b6ff', hi: '#d3f3ff', lo: '#1467b8' },
};
const INK = '#141226';

function blank(w: number, h: number): Ctx {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d')!;
}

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

export function loadArt(): Promise<void> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => {
      sheet = img;
      done();
    };
    img.onerror = () => done(); // a plain stand-in is drawn instead
    img.src = sheetUrl;
  });
}

/** The sheet with the white coat dyed. White cloth is the only pale grey below his head. */
function coatSheet(id: string): HTMLCanvasElement | null {
  if (!sheet) return null;
  let c = coats.get(id);
  if (c) return c;
  const g = blank(sheet.width, sheet.height);
  g.drawImage(sheet, 0, 0);
  const dye = COATS.find((k) => k.id === id)?.colors[0] ?? '#ffffff';
  if (dye !== '#ffffff') {
    const [dr, dg, db] = [1, 3, 5].map((i) => parseInt(dye.slice(i, i + 2), 16) / 255) as [number, number, number];
    const image = g.getImageData(0, 0, sheet.width, sheet.height);
    const px = image.data;
    for (let i = 0; i < px.length; i += 4) {
      const row = Math.floor(i / 4 / sheet.width) % TILE.h;
      const [r, gr, b] = [px[i]!, px[i + 1]!, px[i + 2]!];
      if (row < 27 || Math.min(r, gr, b) < 120 || Math.max(r, gr, b) - Math.min(r, gr, b) > 48) continue;
      px[i] = r * dr;
      px[i + 1] = gr * dg;
      px[i + 2] = b * db;
    }
    g.putImageData(image, 0, 0);
  }
  c = g.canvas;
  coats.set(id, c);
  return c;
}

/** Draw Mr. Zorn with the middle of his feet at x, y. He always wears his goggles. */
export function drawZorn(ctx: Ctx, x: number, y: number, facing: -1 | 1, pose: Pose, coat: string, goggles: string): void {
  const [tx, ty, lo, hi, eye] = POSES[pose];
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing, 1);
  ctx.translate(-TILE.x, -TILE.y);
  const art = coatSheet(coat);
  if (art) ctx.drawImage(art, tx * TILE.w, ty * TILE.h, TILE.w, TILE.h, 0, 0, TILE.w, TILE.h);
  else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(38, 12, 20, 58);
  }
  const [lens, shine, shade] = (GOGGLES.find((g) => g.id === goggles) ?? GOGGLES[0]!).colors as [string, string, string];
  const box = (c: string, bx: number, by: number, w: number, h: number): void => {
    ctx.fillStyle = c;
    ctx.fillRect(bx, by, w, h);
  };
  box(INK, lo + 1, eye - 1, hi - 8 - lo, 3);
  box('#3b4664', lo + 1, eye, hi - 8 - lo, 1);
  box(INK, hi - 8, eye - 3, 11, 7);
  box(shade, hi - 7, eye - 2, 9, 5);
  box(lens, hi - 6, eye - 2, 7, 4);
  box(shine, hi - 3, eye - 2, 3, 2);
  ctx.restore();
}

// Small pixel sprites -------------------------------------------------------

const cache = new Map<string, HTMLCanvasElement>();
function sprite(key: string, w: number, h: number, paint: (set: (x: number, y: number, c: string) => void, g: Ctx) => void): HTMLCanvasElement {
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

/** The Entropy Gremlin: a lopsided tangle of fur that will not hold its shape. `throwing` opens its hands. */
function gremlin(frame: number, throwing: boolean): HTMLCanvasElement {
  return sprite(`gremlin${frame}${throwing}`, 48, 40, (set) => {
    const rng = seeded(11 + frame);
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
    const [fur, dark, pale] = ['#38c793', '#1b7a68', '#a4f5cf'];
    // Tufts in every direction, different in each frame.
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2 + rng() * 0.3;
      const len = 14 + rng() * 5;
      line(23, 19, Math.round(23 + Math.cos(a) * len), Math.round(19 + Math.sin(a) * len * 0.85), i % 3 === 0 ? dark : fur);
    }
    oval(23, 19, 12, 11, fur);
    oval(25, 24, 8, 5, pale);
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

function spark(frame: number): HTMLCanvasElement {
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

// The lab -------------------------------------------------------------------

const GROUPS: Record<number, string> = { 0: '#c9577a', 1: '#d1843e', 2: '#3f8fa8', 3: '#3f8fa8', 4: '#3c9a72', 5: '#3c9a72', 6: '#6d74cf', 7: '#8b5fc0' };
let lab: { key: string; canvas: HTMLCanvasElement } | null = null;

/** The wall, the scrambled table and the floor. Drawn once for each arena size and scale. */
function backdrop(w: number, h: number, scale: number): HTMLCanvasElement {
  const key = `${w}x${h}@${scale}`;
  if (lab?.key === key) return lab.canvas;
  const g = blank(Math.round(w * scale), Math.round(h * scale));
  g.scale(scale, scale);
  const rng = seeded(7);
  const floor = h - FLOOR;
  g.fillStyle = '#1d2a5c';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#233370';
  for (let y = 0; y < floor; y += 24) for (let x = (y / 24) % 2 ? -20 : 0; x < w; x += 40) g.fillRect(x + 1, y + 1, 38, 22);
  // Element tiles knocked loose from the table, at odd angles.
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '800 13px "Avenir Next", "Segoe UI", system-ui, sans-serif';
  const order = [...ELEMENTS].sort(() => rng() - 0.5);
  const cols = Math.max(4, Math.round(w / 62));
  order.forEach((e, i) => {
    const x = ((i % cols) + 0.5) * (w / cols) + (rng() - 0.5) * 16;
    const y = 52 + Math.floor(i / cols) * 44 + (rng() - 0.5) * 14;
    if (y > floor - 22) return;
    g.save();
    g.translate(x, y);
    g.rotate((rng() - 0.5) * 0.9);
    g.globalAlpha = 0.34;
    g.fillStyle = GROUPS[e.col]!;
    g.fillRect(-13, -14, 26, 28);
    g.globalAlpha = 0.5;
    g.fillStyle = '#ffffff';
    g.fillText(e.symbol, 0, 1);
    g.restore();
  });
  // Bench edge and floor
  g.fillStyle = INK;
  g.fillRect(0, floor, w, FLOOR);
  g.fillStyle = '#f2b84b';
  g.fillRect(0, floor + 1, w, 4);
  g.fillStyle = '#ffdf94';
  g.fillRect(0, floor + 1, w, 1);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = (x / 32) % 2 ? '#8a4a2c' : '#9c5733';
    g.fillRect(x, floor + 6, 31, FLOOR - 6);
  }
  lab = { key, canvas: g.canvas };
  return g.canvas;
}

/** The atom so far, behind the action: a packed nucleus and electrons in energy levels. */
export function drawAtom(ctx: Ctx, counts: Counts, cx: number, cy: number, t: number, size = 1): void {
  const rings = [26, 38, 50, 62].map((r) => r * size);
  const filled = levels(counts.e);
  ctx.save();
  ctx.fillStyle = 'rgba(13, 18, 48, .82)';
  ctx.beginPath();
  ctx.arc(cx, cy, 70 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#5b6fc4';
  ctx.stroke();
  ctx.lineWidth = 1;
  filled.forEach((n, level) => {
    const r = rings[level]!;
    ctx.strokeStyle = 'rgba(130, 200, 255, .55)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2 + (t * (level % 2 ? -0.5 : 0.5)) / (level + 1);
      ctx.fillStyle = INK;
      dot(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.4 * size);
      ctx.fillStyle = PARTICLE_COLORS.e.base;
      dot(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.5 * size);
    }
  });
  // Protons and neutrons mixed evenly through a sunflower spiral.
  const total = counts.p + counts.n;
  const rr = Math.min(4.2, 19 / Math.sqrt(Math.max(total, 1))) * size;
  let owed = 0;
  for (let i = 0; i < total; i++) {
    owed += counts.p;
    const isP = owed * 2 >= total;
    if (isP) owed -= total;
    const a = i * 2.39996;
    const d = rr * 1.12 * Math.sqrt(i + (total > 1 ? 0.35 : 0));
    const [x, y] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
    ctx.fillStyle = INK;
    dot(ctx, x, y, rr + 0.7);
    ctx.fillStyle = PARTICLE_COLORS[isP ? 'p' : 'n'].base;
    dot(ctx, x, y, rr);
    ctx.fillStyle = PARTICLE_COLORS[isP ? 'p' : 'n'].hi;
    dot(ctx, x - rr * 0.3, y - rr * 0.3, rr * 0.35);
  }
  ctx.restore();
}

function dot(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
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
  /** The pose after a correct check. */
  cheer: boolean;
}

export function drawArena(ctx: Ctx, sim: Sim, scale: number, look: Look): void {
  const { w, h } = sim;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(backdrop(w, h, scale), 0, 0, w, h);
  drawAtom(ctx, sim.counts, w / 2, (sim.floorY + 40) / 2 - 6, look.time);

  const flap = Math.floor(look.time * 5) % 2;
  const g = gremlin(flap, sim.sinceDrop < 0.22);
  ctx.drawImage(g, Math.round(sim.gremlinX - 24), Math.round(2 + (look.calm ? 0 : Math.sin(look.time * 4) * 2)));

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
export function drawMenuScene(ctx: Ctx, w: number, h: number, scale: number, look: Pick<Look, 'coat' | 'goggles'>): void {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(backdrop(w, h, scale), 0, 0, w, h);
  const floor = h - FLOOR;
  const cx = w * 0.36;
  drawAtom(ctx, { p: 6, n: 6, e: 6 }, cx, floor / 2 + 2, 0.6, Math.min(1, floor / 150));
  ctx.save();
  ctx.translate(Math.round(w - 74), 6);
  ctx.scale(1.5, 1.5);
  ctx.drawImage(gremlin(0, true), 0, 0);
  ctx.restore();
  const bits: [Particle, number, number, number][] = [['p', 1, 0.5, 0.2], ['e', 2, 0.53, 0.46], ['n', 5, 0.49, 0.76], ['e', 1, 0.95, 0.76]];
  for (const [type, n, x, y] of bits) drawParticle(ctx, type, n, x * w, y * floor);
  ctx.save();
  const z = Math.min(1.7, floor / 74);
  ctx.translate(Math.round(w * 0.12), floor);
  ctx.scale(z, z);
  drawZorn(ctx, 0, 0, 1, 'thumb', look.coat, look.goggles);
  ctx.restore();
}

/** Mr. Zorn alone, for the locker. */
export function drawPortrait(ctx: Ctx, look: Pick<Look, 'coat' | 'goggles'>): void {
  const { width, height } = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = false;
  const s = Math.floor(height / 64);
  ctx.setTransform(s, 0, 0, s, width / 2, height - s);
  drawZorn(ctx, 0, 0, 1, 'idle0', look.coat, look.goggles);
}
