import { drawScenery } from './scenery.ts';
// The night laboratory behind the arena, in layers like a 16-bit console game:
// a dithered sky, two rows of hills, then the lab. All of it is drawn here, one
// art pixel per arena pixel, and kept darker than anything the player catches.

import { ELEMENTS } from './chem.ts';
import { drawTextCentred } from './font.ts';
import { FLOOR, seeded } from './sim.ts';

type Ctx = CanvasRenderingContext2D;
export const INK = '#141226';
/** How far each layer can slide to either side, in pixels. */
const SLIDE = { hills: 4, lab: 10 };

export function blank(w: number, h: number): Ctx {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d')!;
}

/** A filled circle with hard pixel edges. */
export function pixelDisc(ctx: Ctx, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt((r + 0.4) ** 2 - y * y));
    ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
  }
}

/** A circle one pixel thick. */
export function pixelRing(ctx: Ctx, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color;
  let [x, y, d] = [r, 0, 1 - r];
  while (x >= y) {
    for (const [a, b] of [[x, y], [y, x], [-x, y], [-y, x], [x, -y], [y, -x], [-x, -y], [-y, -x]] as const) ctx.fillRect(cx + a, cy + b, 1, 1);
    y++;
    if (d < 0) d += 2 * y + 1;
    else {
      x--;
      d += 2 * (y - x) + 1;
    }
  }
}

const SKY = ['#0f0b2c', '#17123f', '#1f1c57', '#282a70', '#2f3c86', '#365093'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** A sky that runs through `colors` from the top down to `bottom`. */
export function ditherSky(g: Ctx, w: number, h: number, bottom: number, colors: readonly string[]): void {
  for (let y = 0; y < h; y++) {
    const at = Math.min(1, y / bottom) * (colors.length - 1);
    const band = Math.min(colors.length - 2, Math.floor(at));
    g.fillStyle = colors[band]!;
    g.fillRect(0, y, w, 1);
    g.fillStyle = colors[band + 1]!;
    // Checkered steps between two colours, the way a small palette makes a gradient.
    for (let x = 0; x < w; x++) if ((at - band) * 16 > BAYER[(y % 4) * 4 + (x % 4)]! + 0.5) g.fillRect(x, y, 1, 1);
  }
}

function sky(w: number, h: number): Ctx {
  const g = blank(w, h);
  const floor = h - FLOOR;
  ditherSky(g, w, h, floor, SKY);
  const rng = seeded(21);
  for (let i = 0; i < (w * floor) / 1300; i++) {
    const [x, y] = [Math.floor(rng() * w), Math.floor(rng() * floor * 0.7)];
    g.fillStyle = i % 4 ? '#6d78c9' : '#dfe5ff';
    g.fillRect(x, y, 1, 1);
    if (i % 9 === 0) {
      g.fillStyle = '#6d78c9';
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) g.fillRect(x + dx, y + dy, 1, 1);
    }
  }
  const [mx, my] = [Math.round(w * 0.84), Math.round(floor * 0.27)];
  pixelDisc(g, mx, my, 13, '#8f97d6');
  pixelDisc(g, mx - 2, my - 2, 10, '#bcc3ee');
  for (const [dx, dy, r] of [[-5, -4, 2], [3, 2, 3], [-3, 5, 1]] as const) pixelDisc(g, mx + dx, my + dy, r, '#8f97d6');
  return g;
}

function hills(w: number, h: number): Ctx {
  const g = blank(w + SLIDE.hills * 2, h);
  const floor = h - FLOOR;
  const rows = [[0.62, 26, '#252766', '#343a85', 3], [0.76, 18, '#1a1a4c', '#262a69', 8]] as const;
  for (const [top, rough, color, edge, seed] of rows) {
    const rng = seeded(seed);
    let y = floor * top;
    let slope = 0;
    for (let x = 0; x < g.canvas.width; x++) {
      if (x % 9 === 0) slope = rng() * 1.8 - 0.9 + ((floor * top - y) / rough) * 0.5;
      y += slope;
      g.fillStyle = color;
      g.fillRect(x, Math.round(y), 1, floor - Math.round(y));
      g.fillStyle = edge;
      g.fillRect(x, Math.round(y), 1, 2);
      if (x % 2) g.fillRect(x, Math.round(y) + 2, 1, 2);
    }
  }
  return g;
}

const GROUPS: Record<number, [string, string, string]> = {
  0: ['#55294f', '#6f3b66', '#381b3c'], 1: ['#573a3c', '#724e4c', '#3a262e'], 2: ['#24436a', '#315a84', '#182d4c'], 3: ['#24436a', '#315a84', '#182d4c'],
  4: ['#224a50', '#2f6262', '#17323c'], 5: ['#224a50', '#2f6262', '#17323c'], 6: ['#36397c', '#4a4e98', '#252756'], 7: ['#452f72', '#5b418f', '#2e1f50'],
};

/** An element tile knocked loose from the table, turned without smoothing. */
function tile(g: Ctx, symbol: string, col: number, cx: number, cy: number, angle: number): void {
  const [base, hi, lo] = GROUPS[col]!;
  const t = blank(26, 28);
  const box = (c: string, x: number, y: number, w: number, h: number): void => {
    t.fillStyle = c;
    t.fillRect(x, y, w, h);
  };
  box(INK, 0, 0, 26, 28);
  box(lo, 1, 1, 24, 26);
  box(hi, 1, 1, 23, 25);
  box(base, 3, 3, 21, 23);
  drawTextCentred(t, symbol, 13, 7, '#8f97cc', 2);
  const from = t.getImageData(0, 0, 26, 28).data;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  for (let y = -20; y <= 20; y++) {
    for (let x = -20; x <= 20; x++) {
      const [u, v] = [Math.floor(x * cos + y * sin + 13), Math.floor(y * cos - x * sin + 14)];
      if (u < 0 || v < 0 || u > 25 || v > 27) continue;
      const i = (v * 26 + u) * 4;
      g.fillStyle = `rgb(${from[i]},${from[i + 1]},${from[i + 2]})`;
      g.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

/** Glassware on the back bench: a flask, a beaker or a tube, with something bright inside. */
function glass(g: Ctx, kind: number, x: number, base: number, color: string, hi: string): void {
  const rows: [number, number][] = []; // left edge and width of each row, from the top
  if (kind === 0) for (let i = 0; i < 24; i++) rows.push(i < 9 ? [7, 5] : [Math.max(0, 7 - Math.floor((i - 8) / 2)), Math.min(19, 5 + 2 * Math.floor((i - 8) / 2))]);
  else if (kind === 1) for (let i = 0; i < 17; i++) rows.push([2, 14]);
  else for (let i = 0; i < 22; i++) rows.push([6, 6]);
  const fill = Math.round(rows.length * 0.45);
  rows.forEach(([l, w], i) => {
    const y = base - rows.length + i;
    g.fillStyle = '#7c88c9';
    g.fillRect(x + l - 1, y, w + 2, 1);
    g.fillStyle = i >= fill ? color : '#222a60';
    g.fillRect(x + l, y, w, 1);
    g.fillStyle = i === fill ? hi : '#aab6ee';
    g.fillRect(x + l + (i === fill ? 0 : 1), y, i === fill ? w : 1, 1);
  });
  g.fillStyle = '#7c88c9';
  const [l, w] = rows[0]!;
  g.fillRect(x + l - 2, base - rows.length - 1, w + 4, 2);
}

function lab(w: number, h: number): Ctx {
  const W = w + SLIDE.lab * 2;
  const g = blank(W, h);
  const floor = h - FLOOR;
  const box = (c: string, x: number, y: number, bw: number, bh: number): void => {
    g.fillStyle = c;
    g.fillRect(x, y, bw, bh);
  };
  // Window frame: a beam along the top and steel posts.
  const post = (x: number): void => {
    ['#0d0b24', '#4a4f91', '#373b78', '#2c2f64', '#232552', '#191a40', '#0d0b24'].forEach((c, i) => box(c, x + i * 2, 0, 2, floor));
    for (let y = 26; y < floor - 20; y += 44) {
      box('#0d0b24', x + 5, y, 4, 4);
      box('#6970b5', x + 5, y, 2, 2);
    }
  };
  const posts = w < 360 ? [0.02, 0.94] : [0.02, 0.24, 0.73, 0.955];
  for (const x of posts) post(Math.round(x * W));
  ['#0d0b24', '#232552', '#2c2f64', '#373b78', '#191a40', '#0d0b24'].forEach((c, i) => box(c, 0, i * 2, W, 2));
  // The scrambled table, floating clear of the chamber in the middle.
  const rng = seeded(7);
  const order = [...ELEMENTS].sort(() => rng() - 0.5);
  const side = w < 360 ? 1 : 2;
  let n = 0;
  for (let row = 0; 62 + row * 46 < floor - 44; row++) {
    for (let c = 0; c < side * 2; c++) {
      const e = order[n++];
      if (!e) break;
      const right = c >= side;
      const slot = (w / 2 - 82) / side;
      const x = (right ? W / 2 + 82 : SLIDE.lab) + ((c % side) + 0.5) * slot + (rng() - 0.5) * 10;
      tile(g, e.symbol, e.col, Math.round(x), Math.round(60 + row * 46 + (rng() - 0.5) * 18), (rng() - 0.5) * 0.8);
    }
  }
  // The back bench
  const bench = floor - 9;
  box('#0d0b24', 0, bench - 1, W, 10);
  box('#4a4f91', 0, bench, W, 2);
  box('#2c2f64', 0, bench + 2, W, 7);
  for (let x = 6; x < W; x += 24) box('#191a40', x, bench + 4, 12, 2);
  const liquids = [['#2f8f7a', '#7fe0c0'], ['#8f3f7c', '#e08ac4'], ['#95702c', '#f0c868'], ['#3468a8', '#86c0f0']] as const;
  for (let x = 16, i = 0; x < W - 20; x += 29 + Math.floor(rng() * 16), i++) {
    if (Math.abs(x + 9 - W / 2) < 34) continue;
    const [c, hi] = liquids[i % 4]!;
    glass(g, i % 3, x, bench - 1, c, hi);
  }
  return g;
}

function ground(w: number): Ctx {
  const g = blank(w, FLOOR);
  const box = (c: string, x: number, y: number, bw: number, bh: number): void => {
    g.fillStyle = c;
    g.fillRect(x, y, bw, bh);
  };
  box(INK, 0, 0, w, FLOOR);
  box('#fff0b0', 0, 1, w, 1);
  box('#f2b84b', 0, 2, w, 2);
  box('#b8722c', 0, 4, w, 1);
  for (let x = 0; x < w; x += 24) {
    const on = (x / 24) % 2 === 0;
    const [base, hi, lo] = on ? ['#7a4a8c', '#9c68ae', '#52306a'] : ['#5c3a78', '#7a5298', '#402658'];
    box(lo!, x, 6, 23, FLOOR - 7);
    box(hi!, x, 6, 22, FLOOR - 9);
    box(base!, x + 2, 8, 20, FLOOR - 11);
    for (let i = 0; i < 18; i += 2) box(lo!, x + 3 + i, FLOOR - 5 + ((i / 2) % 2), 1, 1);
  }
  return g;
}

interface Layers { key: string; sky: HTMLCanvasElement; hills: HTMLCanvasElement; lab: HTMLCanvasElement; ground: HTMLCanvasElement }
let layers: Layers | null = null;

function made(w: number, h: number): Layers {
  const key = `${w}x${h}`;
  if (layers?.key !== key) layers = { key, sky: sky(w, h).canvas, hills: hills(w, h).canvas, lab: lab(w, h).canvas, ground: ground(w).canvas };
  return layers;
}

/** Sky, hills and lab. `lean` runs from -0.5 at the left of the arena to 0.5 at the right. */
export function drawBackdrop(ctx: Ctx, w: number, h: number, lean: number): void {
  const l = made(w, h);
  if (!drawScenery(ctx, 'atom', w, h, lean, 0.23)) {
    ctx.drawImage(l.sky, 0, 0);
    ctx.drawImage(l.hills, Math.round(-SLIDE.hills - lean * 2 * SLIDE.hills), 0);
    ctx.drawImage(l.lab, Math.round(-SLIDE.lab - lean * 2 * SLIDE.lab), 0);
  }
}

/** The column under the atom chamber. */
export function drawPedestal(ctx: Ctx, x: number, top: number, floor: number): void {
  ['#0d0b24', '#6970b5', '#4a4f91', '#373b78', '#2c2f64', '#191a40', '#0d0b24'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x) - 14 + i * 4, Math.round(top), 4, Math.round(floor - top));
  });
}

export function drawFloor(ctx: Ctx, w: number, h: number): void {
  ctx.drawImage(made(w, h).ground, 0, h - FLOOR);
}
