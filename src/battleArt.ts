// The boss fights on the canvas: the nine broken machines, the Great Table, the
// practice board, the consoles and the repair beam. One art pixel per arena
// pixel. Each machine is drawn twice in one: crooked and smoking at first, then
// straight and lit, part by part, as `fixed` runs from 0 to 1.

import { drawPops, drawZorn, gremlin, spark, type Ctx, type Look, type Pose } from './art.ts';
import { INK, drawBackdrop, drawFloor, pixelDisc, pixelRing } from './backdrop.ts';
import { drawBay } from './bayArt.ts';
import { BEAM, type BossId, type BattleSim } from './battle.ts';
import { drawTextCentred } from './font.ts';
import { drawForest } from './forestArt.ts';
import { drawHarbor } from './harborArt.ts';
import { drawCity, drawStreet } from './heightsArt.ts';
import type { PartnerLook } from './closet.ts';
import { drawLouie } from './louie.ts';
import { drawPartner } from './partner.ts';
import { drawCave } from './minesArt.ts';
import type { WorldId } from './registry.ts';
import { drawRidge } from './ridgeArt.ts';
import { FLOOR, PLAYER, seeded } from './sim.ts';
import { painter, type Paint } from './sorterArt.ts';
import { SPARK_PLACE } from './sparkArt.ts';
import { VOLCANO_PLACE } from './volcanoArt.ts';

/** The colors of answers 1 to 4, the same on the consoles and the buttons. */
export const CONSOLES = ['#ff8a6b', '#5fc8ff', '#ffd23f', '#c79bff'] as const;
const GOOD = '#7df0a8';
const BAD = '#ff5a4a';
export const MACHINE = { w: 150, h: 96 };
const CONSOLE_H = 34;

// The places --------------------------------------------------------------------------------

export function drawPlace(world: WorldId, ctx: Ctx, w: number, h: number, lean: number, done: number): void {
  switch (world) {
    case 'atom':
      drawBackdrop(ctx, w, h, lean);
      return drawFloor(ctx, w, h);
    case 'heights':
      drawCity(ctx, w, h, lean);
      return drawStreet(ctx, h);
    case 'harbor': return drawHarbor(ctx, w, h, lean);
    case 'ridge': return drawRidge(ctx, w, h, lean);
    case 'forest': return drawForest(ctx, w, h, lean, 0.2);
    case 'spark': return SPARK_PLACE.background(ctx, w, h, lean, done);
    case 'mines': return drawCave(ctx, w, h, lean);
    case 'solutions': return drawBay(ctx, w, h, lean, done);
    case 'volcano': return VOLCANO_PLACE.background(ctx, w, h, lean, done);
  }
}

// Parts of machines --------------------------------------------------------------------------

/** A plate with a dark outline, a light edge and a dark edge. */
function plate(box: Paint, x: number, y: number, w: number, h: number, [face, hi, lo]: readonly [string, string, string]): void {
  box(INK, x - 1, y - 1, w + 2, h + 2);
  box(face, x, y, w, h);
  box(hi, x, y, w, 2);
  box(hi, x, y, 2, h);
  box(lo, x, y + h - 2, w, 2);
  box(lo, x + w - 2, y, 2, h);
}

/** A thick line with an outline. */
function rod(box: Paint, x0: number, y0: number, x1: number, y1: number, color: string, size = 3): void {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (const [c, k] of [[INK, 1], [color, 0]] as const) {
    for (let i = 0; i <= n; i++) box(c, x0 + ((x1 - x0) * i) / (n || 1) - size / 2 - k, y0 + ((y1 - y0) * i) / (n || 1) - size / 2 - k, size + 2 * k, size + 2 * k);
  }
}

const knob = (g: Ctx, x: number, y: number, r: number, color: string): void => {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  pixelDisc(g, cx, cy, r + 1, INK);
  pixelDisc(g, cx, cy, r, color);
  g.fillStyle = '#ffffff';
  g.fillRect(cx - Math.ceil(r / 2), cy - Math.ceil(r / 2), Math.max(1, Math.floor(r / 3)), Math.max(1, Math.floor(r / 3)));
};

function wheel(g: Ctx, x: number, y: number, r: number, turn: number): void {
  pixelDisc(g, x, y, r + 1, INK);
  pixelDisc(g, x, y, r, '#c4455a');
  pixelDisc(g, x, y, r - 3, '#3a2440');
  const box = painter(g);
  for (let i = 0; i < 3; i++) {
    const a = turn + (i * Math.PI) / 3;
    rodThin(box, x - Math.cos(a) * (r - 2), y - Math.sin(a) * (r - 2), x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2), '#e58a94');
  }
  pixelDisc(g, x, y, 2, '#ffd23f');
}
function rodThin(box: Paint, x0: number, y0: number, x1: number, y1: number, color: string, size = 2): void {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) box(color, x0 + ((x1 - x0) * i) / (n || 1) - size / 2, y0 + ((y1 - y0) * i) / (n || 1) - size / 2, size, size);
}

type Steel = readonly [string, string, string];
const BLUE: Steel = ['#5a66b0', '#96a2ea', '#333c78'];
const DARK: Steel = ['#2a2c5c', '#454a8c', '#1a1b3e'];
const BRASS: Steel = ['#c08a34', '#f4d07a', '#7a4f1c'];
const TEAL: Steel = ['#2f7f86', '#86d3cb', '#1c5260'];
const RED: Steel = ['#a83c4a', '#ee8a84', '#64203a'];
const WOOD: Steel = ['#8a5a38', '#c48a58', '#54341f'];

/** `k` is how much is repaired, `t` the time in seconds, 0 when motion is off. */
type Machine = (g: Ctx, box: Paint, k: number, t: number) => void;

/** Straight at 1, crooked at 0. */
const bend = (k: number, most: number): number => (1 - k) * most;

/** Every machine, and the practice board. */
export type MachineKind = BossId | 'warmup';
const MACHINES: Record<MachineKind, Machine> = {
  // A counting machine with one window for each particle.
  atom(g, box, k, t) {
    const lean = Math.round(bend(k, 6));
    plate(box, 40, 6 + lean, 70, 14, BRASS);
    drawTextCentred(g, '+ 0 −', 75, 9 + lean, INK);
    plate(box, 16, 22, 118, 60, BLUE);
    const wild = Math.floor(t * 6);
    ['#ff7a6b', '#c9cfe8', '#6fd0ff'].forEach((c, i) => {
      const drop = Math.round(bend(k, [3, -2, 5][i]!));
      const right = k > (i + 0.5) / 3;
      plate(box, 24 + i * 36, 30 + drop, 30, 30, DARK);
      drawTextCentred(g, right ? '6' : String((wild * (i + 3) + i * 4 + 1) % 10), 39 + i * 36, 38 + drop, right ? GOOD : c, 2);
      box(right ? GOOD : BAD, 36 + i * 36, 68, 6, 6);
    });
    rod(box, 138, 58, 138 + bend(k, 8), 34 + bend(k, 14), '#a9b0d8');
    knob(g, 138 + bend(k, 8), 32 + bend(k, 14), 5, '#ffd23f');
  },
  // An elevator that has stopped between two levels.
  heights(_g, box, k, t) {
    plate(box, 38, 2, 74, 82, ['#6a4a9a', '#a586d8', '#3a2560']);
    box(INK, 48, 8, 54, 74);
    box('#241a48', 50, 10, 50, 70);
    for (let i = 0; i < 3; i++) {
      box('#b79ae0', 50, 32 + i * 23, 50, 2);
      box(k > (i + 0.5) / 3 ? GOOD : BAD, 104, 24 + i * 23, 5, 5);
    }
    const y = 35 + Math.round(bend(k, 13) + (k < 1 ? Math.sin(t * 9) * 1.5 : 0));
    const lean = Math.round(bend(k, 5));
    rod(box, 75, 10, 75, y, '#c9cfe8', 2);
    plate(box, 56, y, 38, 20, BRASS);
    box('#fff3c4', 60, y + 4, 13 - lean, 13);
    box('#fff3c4', 77 + lean, y + 4, 13 - lean, 13);
    // Two electrons share the car: one arrow up, one down.
    for (const [x, down] of [[66, false], [83, k > 0.6]] as const) {
      box(INK, x, y + 6, 2, 9);
      for (let i = 0; i < 3; i++) box(INK, x - i, down ? y + 14 - i : y + 6 + i, 2 + i * 2, 1);
    }
    plate(box, 114, 40, 14, 30, DARK);
    for (let i = 0; i < 4; i++) box(k > i / 4 ? GOOD : Math.floor(t * 5 + i) % 2 ? '#ffd23f' : BAD, 119, 44 + i * 6, 4, 4);
  },
  // A crane with all of its positive cargo on one side.
  harbor(g, box, k) {
    const tilt = bend(k, 15);
    for (let y = 22; y < 82; y += 12) {
      rod(box, 68, y, 82, y + 12, '#b98a3a', 1);
      rod(box, 82, y, 68, y + 12, '#b98a3a', 1);
    }
    rod(box, 67, 20, 67, 84, '#ffc24a');
    rod(box, 83, 20, 83, 84, '#ffc24a');
    rod(box, 12, 18 - tilt, 138, 18 + tilt, '#ffc24a', 5);
    plate(box, 64, 8, 22, 18, RED);
    for (const [side, sign, color] of [[-1, '−', '#4aa3e8'], [1, '+', '#f0605a']] as const) {
      const [x, y] = [75 + side * 52, 20 + side * tilt];
      rod(box, x, y, x, y + 20, '#d6dcf4', 1);
      const n = side > 0 && k < 0.7 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        plate(box, x - 12, y + 20 + i * 18, 24, 16, [color, '#ffffff', INK]);
        drawTextCentred(g, sign, x, y + 25 + i * 18, '#ffffff');
      }
    }
    plate(box, 54, 78, 42, 8, DARK);
  },
  // A steam engine.
  ridge(g, box, k, t) {
    const jump = k < 1 ? Math.round(Math.abs(Math.sin(t * 10)) * bend(k, 4)) : 0;
    const y = -jump;
    plate(box, 14, 18 + y, 36, 46, RED);
    box(INK, 20, 24 + y, 22, 16);
    box(k > 0.3 ? '#ffe9a0' : '#5a4660', 22, 26 + y, 18, 12);
    plate(box, 10, 12 + y, 44, 7, BRASS);
    plate(box, 50, 32 + y, 74, 32, ['#3f5a4c', '#7fa48c', '#22362e']);
    for (const x of [66, 88, 108]) box('#d9b25a', x, 32 + y, 3, 32);
    const pipe = Math.round(bend(k, 7));
    rod(box, 108, 32 + y, 108 + pipe, 14 + y, '#2a2c3c', 9);
    plate(box, 101 + pipe, 8 + y, 16, 7, BRASS);
    plate(box, 124, 36 + y, 7, 24, BRASS);
    knob(g, 134, 42 + y, 5, k > 0.6 ? '#fff3a0' : '#5a4660');
    rod(box, 128, 66 + y, 142, 82, '#a9b0d8');
    const turn = t * (2 + bend(k, 10));
    wheel(g, 32, 73, 11, turn);
    wheel(g, 66, 73, 11, turn + 0.5);
    wheel(g, 98, 76, 8, turn);
    const a = turn;
    rod(box, 32 + Math.cos(a) * 6, 73 + Math.sin(a) * 6, 66 + Math.cos(a) * 6, 73 + Math.sin(a) * 6 + bend(k, 8), '#e6ebff', 2);
  },
  // A gardening machine that knots branches. Repaired, it holds a tidy tetrahedral molecule.
  forest(g, box, k, t) {
    plate(box, 50, 62, 50, 22, ['#4c7a46', '#93c880', '#2a4a30']);
    plate(box, 66, 46, 18, 18, WOOD);
    const sway = k < 1 ? Math.sin(t * 5) * bend(k, 5) : 0;
    const neat = [[75, 8], [38, 48], [112, 48], [96, 26]] as const;
    const knot = [[40, 12], [24, 30], [118, 14], [128, 44]] as const;
    neat.forEach(([x, y], i) => {
      const [kx, ky] = knot[i]!;
      const [ex, ey] = [x + (kx - x) * (1 - k) + sway * (i % 2 ? 1 : -1), y + (ky - y) * (1 - k)];
      const mid = bend(k, i % 2 ? 22 : -22);
      rod(box, 75, 40, (75 + ex) / 2 + mid, (40 + ey) / 2 + mid / 2, '#8a5a38');
      rod(box, (75 + ex) / 2 + mid, (40 + ey) / 2 + mid / 2, ex, ey, '#8a5a38');
      knob(g, ex, ey, 7, k > (i + 0.5) / 4 ? '#e8f4ff' : '#b9c46a');
      drawTextCentred(g, 'H', Math.round(ex), Math.round(ey) - 3, INK);
    });
    knob(g, 75, 40, 11, '#4a5a78');
    drawTextCentred(g, 'C', 75, 37, '#ffffff');
    for (let i = 0; i < 4; i++) box(k > i / 4 ? GOOD : BAD, 58 + i * 10, 71, 5, 5);
  },
  // Two coils with the current jumping between them.
  spark(g, box, k, t) {
    for (const x of [30, 120]) {
      plate(box, x - 17, 66, 34, 18, DARK);
      for (let i = 0; i < 6; i++) plate(box, x - 11, 24 + i * 7, 22, 5, BRASS);
      knob(g, x, 14, 9, k > 0.5 ? '#bff4ff' : '#8f97d6');
    }
    plate(box, 56, 48, 38, 36, BLUE);
    knob(g, 75, 62, 9, '#10243a');
    const needle = -Math.PI / 2 + (k < 1 ? Math.sin(t * 13) * bend(k, 1.2) : 0);
    rodThin(box, 75, 64, 75 + Math.cos(needle) * 8, 64 + Math.sin(needle) * 8, k > 0.9 ? GOOD : BAD);
    if (k < 1) {
      const rng = seeded(1 + Math.floor(t * 12));
      let [x, y] = [40, 14];
      while (x < 110) {
        const [nx, ny] = [Math.min(110, x + 10), 14 + (rng() - 0.5) * bend(k, 40)];
        rodThin(box, x, y, nx, ny, '#ffffff', 3);
        rodThin(box, x, y, nx, ny, '#5fe0ff', 1);
        [x, y] = [nx, ny];
      }
    } else {
      rod(box, 40, 14, 110, 14, '#5fe0ff', 2);
      rod(box, 75, 14, 75, 47, '#5fe0ff', 2);
    }
    for (let i = 0; i < 4; i++) box(k > i / 4 ? GOOD : BAD, 61 + i * 8, 77, 4, 4);
  },
  // A balance that shows whatever it likes.
  mines(g, box, k, t) {
    const tilt = bend(k, 16) * (k < 1 ? 1 + Math.sin(t * 3) * 0.25 : 1);
    plate(box, 44, 74, 62, 10, BRASS);
    rod(box, 75, 24, 75, 74, '#f4d07a', 5);
    rod(box, 22, 24 - tilt, 128, 24 + tilt, '#f4d07a', 4);
    for (const side of [-1, 1]) {
      const [x, y] = [75 + side * 53, 24 + side * tilt];
      rodThin(box, x, y, x - 13, y + 26, '#d6dcf4', 1);
      rodThin(box, x, y, x + 13, y + 26, '#d6dcf4', 1);
      plate(box, x - 16, y + 26, 32, 5, BRASS);
      plate(box, x - 8, y + 12, 16, 13, side < 0 ? ['#8fd0ff', '#ffffff', '#3f6fae'] : ['#c79bff', '#ffffff', '#6a3fa8']);
    }
    knob(g, 75, 22, 12, '#fff6da');
    const a = -Math.PI / 2 + (k < 1 ? t * bend(k, 7) + bend(k, 1) : 0);
    rodThin(box, 75, 22, 75 + Math.cos(a) * 9, 22 + Math.sin(a) * 9, k === 1 ? '#1b8a68' : '#c22c46');
  },
  // A pump and a tank. The water clears as it is repaired.
  solutions(g, box, k, t) {
    plate(box, 36, 14, 78, 70, TEAL);
    box(INK, 43, 20, 64, 58);
    const murk = ['#4a4a2c', '#4f5a38', '#4a6e58', '#3f8a86', '#3fa9b8', '#5fd6e0'];
    const at = Math.round(k * (murk.length - 1));
    box(murk[at]!, 45, 30, 60, 46);
    box(at > 3 ? '#d8fbff' : '#7a7a4a', 45, 30, 60, 2);
    const rng = seeded(8);
    for (let i = 0; i < 16; i++) {
      const [x, y, big] = [47 + rng() * 54, rng() * 42, rng() > 0.6];
      if (i / 16 >= k) box(big ? '#2e2c18' : '#6b663a', x, 32 + ((y + t * 5) % 41), big ? 4 : 2, big ? 3 : 2);
      else if (i % 3 === 0) box('#e6fdff', x, 74 - ((y + t * 12) % 41), 2, 2);
    }
    const loose = Math.round(bend(k, 8));
    rod(box, 20, 84, 20, 40 + loose, '#a9b0d8', 6);
    rod(box, 20, 40 + loose, 36, 40 + loose, '#a9b0d8', 6);
    rod(box, 114, 30 - loose, 132, 30 - loose, '#a9b0d8', 6);
    rod(box, 132, 30 - loose, 132, 84, '#a9b0d8', 6);
    knob(g, 20, 58, 7, k > 0.5 ? GOOD : BAD);
    knob(g, 132, 58, 7, k > 0.9 ? GOOD : BAD);
    plate(box, 60, 4 + Math.round(loose / 2), 30, 10, BRASS);
  },
  // The Gremlin's own heater.
  volcano(g, box, k, t) {
    const hot = ['#ff4a2a', '#f0603a', '#d8704a', '#b0705a', '#8a6a6a'][Math.min(4, Math.round(k * 4))]!;
    plate(box, 40, 22, 62, 62, [hot, '#ffd0a0', '#5a2230']);
    box(INK, 50, 44, 42, 30);
    for (let i = 0; i < 6; i++) {
      const tall = 8 + ((Math.sin(t * 8 + i * 2) + 1) * 5 + 4) * (1.4 - k * 0.7);
      box('#ff8a2a', 52 + i * 6.5, 73 - tall, 5, tall);
      box('#ffe14d', 53 + i * 6.5, 73 - tall * 0.5, 3, tall * 0.5);
    }
    for (let x = 56; x < 90; x += 9) box('#3a2030', x, 44, 2, 30);
    const loose = Math.round(bend(k, 10));
    rod(box, 58, 22, 58 - loose, 4, '#a9b0d8', 7);
    rod(box, 86, 22, 86 + loose, 8, '#a9b0d8', 7);
    plate(box, 112, 12, 16, 70, ['#e6ebff', '#ffffff', '#8f97d6']);
    box(INK, 117, 18, 6, 50);
    const full = Math.round(16 + bend(k, 32));
    box(k > 0.8 ? '#5fc8ff' : BAD, 118, 68 - full, 4, full);
    knob(g, 120, 72, 6, k > 0.8 ? '#5fc8ff' : BAD);
    for (let i = 0; i < 3; i++) box(k > (i + 0.5) / 3 ? GOOD : BAD, 62 + i * 9, 33, 5, 5);
  },
  // The table of elements, with its tiles going back one at a time.
  final(_g, box, k, t) {
    plate(box, 4, 4, 142, 74, BRASS);
    box('#1b1a3c', 9, 9, 132, 64);
    rod(box, 24, 78, 18, 88, '#c08a34', 5);
    rod(box, 126, 78, 132, 88, '#c08a34', 5);
    const colors = ['#dd7ba0', '#dc9554', '#5fb2cd', '#5fb2cd', '#5cbf90', '#5cbf90', '#8f96ee', '#b184e4'];
    const rng = seeded(21);
    const spots: [number, number][] = [];
    for (let row = 0; row < 5; row++) for (let col = 0; col < 9; col++) if (row > 0 || col === 0 || col === 8) spots.push([col, row]);
    const order = spots.map((s) => [rng(), s] as const).sort((a, b) => a[0] - b[0]);
    order.forEach(([, [col, row]], i) => {
      const [x, y] = [12 + col * 14, 12 + row * 12];
      if (i / order.length < 0.3 + k * 0.7) {
        box(colors[Math.min(7, col)]!, x, y, 12, 10);
        box('#ffffff', x, y, 12, 1);
        box(INK, x + 4, y + 4, 4, 3);
      } else {
        box('#34376f', x + 1, y + 1, 10, 8);
        const [dx, dy] = [Math.sin(t * 2 + i) * 9 + (rng() - 0.5) * 16, Math.cos(t * 1.7 + i * 2) * 6 + (rng() - 0.5) * 12];
        box(INK, x + dx - 1, y + dy - 1, 11, 10);
        box(colors[Math.min(7, col)]!, x + dx, y + dy, 9, 8);
      }
    });
  },
  // A practice board with five lamps.
  warmup(g, box, k) {
    plate(box, 14, 26, 122, 42, BLUE);
    plate(box, 20, 32, 110, 30, DARK);
    for (let i = 0; i < 5; i++) {
      const on = k * 5 > i + 0.01;
      knob(g, 35 + i * 20, 47, 7, on ? GOOD : '#4d5388');
      if (on) pixelRing(g, 35 + i * 20, 47, 10, '#d6ffe6');
    }
    rod(box, 34, 69, 34, 88, '#8f97d6', 4);
    rod(box, 116, 69, 116, 88, '#8f97d6', 4);
  },
};

/** Draw a machine with the middle of its foot at x, y. */
export function drawMachine(ctx: Ctx, kind: MachineKind, x: number, y: number, fixed: number, t: number, shake = 0): void {
  ctx.save();
  ctx.translate(Math.round(x - MACHINE.w / 2 + (shake ? Math.sin(t * 60) * shake : 0)), Math.round(y - 86));
  MACHINES[kind](ctx, painter(ctx), fixed, t);
  // Smoke from what is still broken.
  if (kind !== 'warmup' && kind !== 'final' && fixed < 1) {
    const puffs = Math.ceil((1 - fixed) * 4);
    for (let i = 0; i < puffs; i++) {
      const age = (t * 0.6 + i * 0.27) % 1;
      ctx.globalAlpha = 0.55 * (1 - age);
      pixelDisc(ctx, Math.round(36 + i * 27 + Math.sin(age * 5 + i) * 4), Math.round(10 - age * 20), 3 + Math.round(age * 4), '#b9bcd8');
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// The arena -------------------------------------------------------------------------------------

export interface BattleLook extends Look {
  kind: MachineKind;
  partner: PartnerLook;
  /** The world whose place is shown. */
  world: WorldId;
  repaired: number;
  needed: number;
  /** How the last beam went, while it still shows. */
  hit: 'good' | 'bad' | null;
}

/** The foot of the machine, over the floor: it stands on a shelf behind the consoles. */
const shelfY = (floor: number): number => floor - 62;

function drawConsole(ctx: Ctx, box: Paint, x: number, floor: number, i: number, near: boolean): void {
  const top = floor - CONSOLE_H;
  const color = CONSOLES[i]!;
  box(INK, x - 21, top, 42, CONSOLE_H + 1);
  box('#46508e', x - 20, top + 1, 40, CONSOLE_H);
  box('#8390ea', x - 20, top + 1, 40, 2);
  box('#2a2f62', x + 17, top + 3, 3, CONSOLE_H - 2);
  box(INK, x - 14, top + 6, 28, 20);
  box(color, x - 13, top + 7, 26, 18);
  box('#ffffff', x - 13, top + 7, 26, 1);
  drawTextCentred(ctx, String(i + 1), x, top + 9, INK, 2);
  box(INK, x - 3, top - 5, 6, 6);
  box(near ? '#ffffff' : color, x - 2, top - 4, 4, 5);
  if (near) for (let k = 0; k < 4; k++) box('#ffcf3f', x - 4 + k, top - 12 + k, 8 - k * 2, 1);
}

export function drawBattle(ctx: Ctx, sim: BattleSim, look: BattleLook): void {
  const { w, h, floorY } = sim;
  const box = painter(ctx);
  const me = Math.round(sim.x + PLAYER.w / 2);
  const fixed = look.repaired / look.needed;
  ctx.imageSmoothingEnabled = false;
  drawPlace(look.world, ctx, w, h, look.calm ? 0 : me / w - 0.5, fixed);

  // The shelf, with one lamp for every repair.
  const shelf = shelfY(floorY);
  const wide = Math.max(170, look.needed * 12 + 12);
  const left = Math.round(w / 2 - wide / 2);
  for (const x of [left + 10, left + wide - 16]) {
    box(INK, x - 1, shelf + 12, 8, 51);
    box('#454c8a', x, shelf + 12, 6, 50);
  }
  drawMachine(ctx, look.kind, w / 2, shelf, fixed, look.time, look.hit === 'bad' && !look.calm ? 2 : 0);
  box(INK, left, shelf, wide, 13);
  box('#6f79b8', left + 1, shelf + 1, wide - 2, 11);
  box('#a9b3e0', left + 1, shelf + 1, wide - 2, 2);
  for (let i = 0; i < look.needed; i++) {
    const x = Math.round(w / 2 + (i - (look.needed - 1) / 2) * 12) - 4;
    box(INK, x, shelf + 4, 8, 7);
    box(i < look.repaired ? GOOD : '#34376f', x + 1, shelf + 5, 6, 5);
    if (i < look.repaired) box('#ffffff', x + 1, shelf + 5, 2, 1);
  }

  if (look.kind !== 'warmup') {
    const flap = Math.floor(look.time * 5) % 2;
    ctx.drawImage(gremlin(flap, sim.sinceDrop < 0.3), Math.round(sim.gremlinX - 24), Math.round(look.calm ? 2 : 2 + Math.sin(look.time * 4) * 2));
  }

  const near = sim.beam ? sim.beam.console : look.cheer ? -1 : sim.aim ?? sim.near;
  const hop = look.cheer && !look.calm ? Math.abs(Math.sin(look.time * 9)) * 7 : 0;
  // The partner stands behind the last console.
  if (look.partner.on) drawPartner(ctx, w - 24, floorY + 5 - (look.calm ? 0 : hop / 2), -1, look.cheer ? 'cheer' : look.hit === 'bad' ? 'think' : 'stand', look.partner);
  sim.consoles.forEach((x, i) => drawConsole(ctx, box, x, floorY, i, i === near));
  drawLouie(ctx, look.louie.x, floorY + 1 - hop, look.louie.facing, look.cheer ? 'bark' : look.louie.pose(look.time));

  if (sim.beam) {
    // The beam runs from the console up to the machine.
    const from = sim.consoles[sim.beam.console]!;
    const t = 1 - sim.beam.left / BEAM;
    const [x1, y1] = [w / 2, shelf - 42];
    const y0 = floorY - CONSOLE_H - 5;
    rodThin(box, from, y0, from + (x1 - from) * t, y0 + (y1 - y0) * t, CONSOLES[sim.beam.console]!, 5);
    rodThin(box, from, y0, from + (x1 - from) * t, y0 + (y1 - y0) * t, '#ffffff', 1);
  } else if (look.hit) {
    const color = look.hit === 'good' ? GOOD : BAD;
    pixelRing(ctx, Math.round(w / 2), shelf - 42, 16, color);
    pixelRing(ctx, Math.round(w / 2), shelf - 42, 22, color);
    for (let i = 0; i < 8; i++) box(i % 2 ? '#ffffff' : color, w / 2 + Math.cos(i * 0.785) * 28 - 2, shelf - 42 + Math.sin(i * 0.785) * 28 - 2, 4, 4);
  }
  for (const s of sim.sparks) ctx.drawImage(spark(look.calm ? 0 : Math.floor(look.time * 12) % 4), Math.round(s.x - 10), Math.round(s.y - 10));

  const pose: Pose = look.cheer ? 'thumb'
    : sim.hurt > 0 ? 'hit'
    : sim.beam ? 'rise'
    : sim.running ? (`run${Math.floor(sim.ticks / 6) % 4}` as Pose)
    : Math.floor(look.time * 1.6) % 2 ? 'idle1' : 'idle0';
  ctx.globalAlpha = sim.safe > 0 && sim.hurt === 0 ? 0.6 : 1;
  drawZorn(ctx, me, floorY + 6 - (sim.beam && !look.calm ? 4 : 0), sim.facing, pose, look.coat, look.goggles);
  ctx.globalAlpha = 1;
  drawPops(ctx, look, w);
}

// Scenes ------------------------------------------------------------------------------------------

export interface StoryPicture {
  world: WorldId;
  machine: MachineKind | null;
  fixed: number;
  /** Where the Gremlin is: up in the air, down with the others, or with a ball and a job. */
  gremlin: 'above' | 'beside' | 'friend' | null;
}

/** The picture over a scene's lines. */
export function drawStory(ctx: Ctx, w: number, h: number, p: StoryPicture, look: Pick<Look, 'coat' | 'goggles'>): void {
  const floor = h - FLOOR;
  ctx.imageSmoothingEnabled = false;
  drawPlace(p.world, ctx, w, h, 0, p.fixed);
  if (p.machine) drawMachine(ctx, p.machine, w * 0.52, floor + 2, p.fixed, 0.35);
  drawLouie(ctx, w * 0.24, floor + 5, 1, p.gremlin === 'friend' ? 'bark' : 'stand0');
  drawZorn(ctx, w * 0.11, floor + 5, 1, p.fixed === 1 ? 'thumb' : 'idle0', look.coat, look.goggles);
  if (p.gremlin) ctx.drawImage(gremlin(0, p.gremlin === 'above'), Math.round(w * 0.88 - 24), p.gremlin === 'above' ? 6 : floor - 30);
  if (p.gremlin === 'friend') {
    pixelDisc(ctx, Math.round(w * 0.76), floor + 1, 5, INK);
    pixelDisc(ctx, Math.round(w * 0.76), floor + 1, 4, '#ff5a4a');
    pixelDisc(ctx, Math.round(w * 0.76) - 1, floor, 1, '#ffffff');
  }
}
