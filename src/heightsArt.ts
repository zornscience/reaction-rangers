import { drawScenery } from './scenery.ts';
// Electron Heights on the canvas: a city at dusk, the apartment tower with its
// rooms, the tubes, the rooftop sign, the atoms and the Gremlin's sparks. One
// art pixel per arena pixel. Everything with letters is HTML, laid over it.

import { drawPops, drawZorn, gremlin, spark, sprite, type Ctx, type Look, type Pose } from './art.ts';
import { INK, blank, ditherSky, pixelDisc } from './backdrop.ts';
import { ORDER, SIDES, atom, level, type Sub } from './electrons.ts';
import { SEND, TUBES, type HeightsSim } from './heightsSim.ts';
import { LOUIE_FOLLOW_GAP, drawLouie } from './louie.ts';
import { FLOOR, PLAYER, seeded } from './sim.ts';

const SLIDE = { far: 3, near: 7 };
const DUSK = ['#2a1b5c', '#4a2a7a', '#7a3a86', '#b04f80', '#e07a6c', '#f8b46a'];
const GOLD = '#ffcf3f';
/** Colours of the sublevels: lit wall and trim. */
const KIND: Record<string, readonly [string, string]> = { s: ['#2f6fb0', '#8fd0ff'], p: ['#2c7a5c', '#8df0b8'], d: ['#8a4a86', '#f0a8e6'] };

type Paint = (color: string, x: number, y: number, w: number, h: number) => void;
const painter = (g: Ctx): Paint => (color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

// Places the screen class shares with the drawing ---------------------------------

/** The ledge over Mr. Zorn's head where the stations are. */
const ledgeY = (floor: number): number => floor - 64;
/** The height of one floor of the tower, and the bottom of the first. */
const storey = (floor: number, levels: number): number => Math.min(34, Math.floor((ledgeY(floor) - 40) / levels));
export const roomY = (floor: number, levels: number, n: number): number => ledgeY(floor) - 4 - storey(floor, levels) * (n - 1) - Math.floor(storey(floor, levels) / 2);
/** The middle of the signs on the ledge. */
export const plateY = (floor: number): number => ledgeY(floor) - 9;
/** The middle of the rooftop sign. */
export const signY = (floor: number): number => Math.round((ledgeY(floor) - 14 + 36) / 2);
/** The middle of the atoms on their stands. */
export const tileY = (floor: number): number => ledgeY(floor) - 42;

// Backdrop -------------------------------------------------------------------------

function sky(w: number, h: number): HTMLCanvasElement {
  const g = blank(w, h);
  const box = painter(g);
  const floor = h - FLOOR;
  ditherSky(g, w, h, floor - 20, DUSK);
  const rng = seeded(12);
  for (let i = 0; i < w / 9; i++) box(i % 3 ? '#a88ad0' : '#ffe9c8', Math.floor(rng() * w), Math.floor(rng() * floor * 0.35), 1, 1);
  pixelDisc(g, Math.round(w * 0.12), Math.round(floor * 0.4), 15, '#ffd98a');
  pixelDisc(g, Math.round(w * 0.12), Math.round(floor * 0.4), 12, '#fff0b8');
  for (let i = 0; i < 4; i++) {
    const [x, y, len] = [rng() * w, floor * (0.3 + rng() * 0.3), 30 + rng() * 40];
    box('#c86a86', x, y, len, 2);
    box('#f0a07c', x + 6, y + 2, len * 0.6, 2);
  }
  return g.canvas;
}

/** A row of apartment blocks with a few lit windows. */
function blocks(w: number, h: number, slide: number, seed: number, wall: string, edge: string, lit: string, tall: number): HTMLCanvasElement {
  const g = blank(w + slide * 2, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const rng = seeded(seed);
  for (let x = -6; x < g.canvas.width;) {
    const bw = 24 + Math.floor(rng() * 26);
    const top = Math.round(floor - floor * tall * (0.55 + rng() * 0.45));
    box(wall, x, top, bw, floor - top);
    box(edge, x, top, bw, 2);
    box(edge, x + bw - 2, top, 2, floor - top);
    if (rng() > 0.5) box(wall, x + 6, top - 9, 2, 9);
    if (rng() > 0.6) box(wall, x + bw - 14, top - 6, 9, 6);
    for (let y = top + 6; y < floor - 8; y += 9) for (let k = x + 4; k < x + bw - 6; k += 7) if (rng() > 0.62) box(rng() > 0.3 ? lit : edge, k, y, 3, 4);
    x += bw + (rng() > 0.7 ? 5 : 0);
  }
  return g.canvas;
}

function street(w: number): HTMLCanvasElement {
  const g = blank(w, FLOOR);
  const box = painter(g);
  box(INK, 0, 0, w, FLOOR);
  box('#ffe0a0', 0, 1, w, 1);
  box('#b9a6c9', 0, 2, w, 6);
  box('#8a78a4', 0, 8, w, 2);
  for (let x = 0; x < w; x += 30) box('#8a78a4', x, 2, 1, 6);
  box('#3a3058', 0, 10, w, FLOOR - 10);
  for (let x = 6; x < w; x += 34) box('#e8c860', x, 16, 16, 2);
  return g.canvas;
}

let layers: { key: string; sky: HTMLCanvasElement; far: HTMLCanvasElement; near: HTMLCanvasElement; street: HTMLCanvasElement } | null = null;
export function drawCity(ctx: Ctx, w: number, h: number, lean: number): void {
  const key = `${w}x${h}`;
  if (layers?.key !== key) {
    layers = {
      key, sky: sky(w, h), street: street(w),
      far: blocks(w, h, SLIDE.far, 5, '#5a3478', '#6e4490', '#f0a86c', 0.62),
      near: blocks(w, h, SLIDE.near, 9, '#33245c', '#46347a', '#ffd070', 0.42),
    };
  }
  if (!drawScenery(ctx, 'heights', w, h, lean, 0.2)) {
    ctx.drawImage(layers.sky, 0, 0);
    ctx.drawImage(layers.far, Math.round(-SLIDE.far - lean * 2 * SLIDE.far), 0);
    ctx.drawImage(layers.near, Math.round(-SLIDE.near - lean * 2 * SLIDE.near), 0);
  }
}

/** The street in front of the city. */
export function drawStreet(ctx: Ctx, h: number): void {
  ctx.drawImage(layers!.street, 0, h - FLOOR);
}

// The tower ------------------------------------------------------------------------

/** The wall the rooms are cut into, from `top` down to the street, with a dark lobby where he runs. */
function wall(box: Paint, x: number, w: number, top: number, floor: number): void {
  box(INK, x - 1, top - 1, w + 2, floor - top + 1);
  box('#6b4a86', x, top, w, floor - top);
  for (let y = top + 5; y < ledgeY(floor); y += 6) for (let k = x + ((y / 6) % 2 ? 2 : 8); k < x + w - 6; k += 13) box('#7a5896', k, y, 6, 1);
  box('#8f6cab', x, top, w, 2);
  box('#8f6cab', x, top, 2, floor - top);
  const ledge = ledgeY(floor);
  box('#241a44', x + 3, ledge + 4, w - 6, floor - ledge - 4);
  for (let k = x + 12; k < x + w - 14; k += 34) {
    box('#33265c', k, ledge + 14, 18, floor - ledge - 14);
    box('#2b2050', k + 2, ledge + 17, 14, floor - ledge - 17);
  }
  box(INK, x - 3, ledge, w + 6, 6);
  box('#c9a6d8', x - 2, ledge + 1, w + 4, 2);
  box('#8f6cab', x - 2, ledge + 3, w + 4, 2);
}

/** The lit pad on the ledge over the place where he stands. */
function pad(box: Paint, x: number, w: number, floor: number, near: boolean): void {
  const y = ledgeY(floor);
  box(INK, x - w / 2, y - 1, w, 7);
  box(near ? GOLD : '#8a7a4a', x - w / 2 + 1, y, w - 2, 5);
  if (near) {
    box('#fff0b0', x - w / 2 + 1, y, w - 2, 1);
    for (let i = 0; i < 3; i++) box(GOLD, x - 2 + i, y + 8 + 2 - i, 5 - i * 2, 1);
  }
}

/** An electron: a small bright ball. */
const ball = (): HTMLCanvasElement => sprite('tower-electron', 9, 9, (set) => {
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
    const d = Math.hypot(x, y);
    if (d < 4.5) set(x + 4, y + 4, d > 3.4 ? INK : x + y < -2 ? '#e8f8ff' : x + y > 3 ? '#2f7fd0' : '#6fc0ff');
  }
});

/** The arrow for one electron in a room. Its direction is the spin. */
function arrow(box: Paint, x: number, y: number, tall: number, up: boolean, color: string): void {
  const top = y - Math.floor(tall / 2);
  box(INK, x - 1, top - 1, 4, tall + 2);
  box(color, x, top, 2, tall);
  for (let i = 1; i <= 3; i++) {
    const row = up ? top + i : top + tall - 1 - i;
    box(color, x - i, row, 1, 2);
    box(color, x + 1 + i, row, 1, 2);
  }
}

function drawRooms(ctx: Ctx, box: Paint, sim: HeightsSim, look: HeightsLook): void {
  const floor = sim.floorY;
  const levels = level(sim.rooms[sim.rooms.length - 1]!.sub);
  const tall = storey(floor, levels);
  const [first, last] = [sim.stations[0]!, sim.stations[sim.stations.length - 1]!];
  const left = first.x - first.w / 2 - (sim.w > 400 ? 24 : 14);
  const width = last.x + last.w / 2 + 8 - left;
  const top = roomY(floor, levels, levels) - Math.ceil(tall / 2) - 3;
  wall(box, left, width, top, floor);
  for (let n = 1; n <= levels; n++) {
    const y = roomY(floor, levels, n) + Math.ceil(tall / 2);
    box('#4a3266', left + 2, y - 1, width - 4, 2);
  }
  sim.rooms.forEach((r, i) => {
    const { x, w } = sim.stations[r.col]!;
    const y = roomY(floor, levels, level(r.sub));
    const [high, half] = [tall - 5, w / 2];
    const n = sim.slots[i]! - (sim.sending > 0 && sim.sentTo === i ? 1 : 0);
    const [lit, trim] = KIND[r.sub[1]!]!;
    const next = !look.cheer && sim.stations[r.col] === sim.stations[sim.near] && sim.slotFor(r.col) === i;
    box(next ? GOLD : INK, x - half, y - high / 2 - 1, w, high + 2);
    box(n ? lit : '#1d1638', x - half + 1, y - high / 2, w - 2, high);
    if (n) box(trim, x - half + 1, y - high / 2, w - 2, 1);
    const color = sim.base[i]! > 0 ? '#c3d2ea' : '#ffffff';
    const long = Math.min(15, high - 5);
    if (n === 1) arrow(box, x - 7, y, long, true, color);
    if (n === 2) {
      arrow(box, x - 7, y, long, true, color);
      arrow(box, x + 5, y, long, false, color);
    }
  });
  sim.stations.forEach((s, i) => pad(box, s.x, s.w, floor, !look.cheer && i === sim.near));
  if (sim.sending > 0 && sim.sentTo >= 0) {
    const r = sim.rooms[sim.sentTo]!;
    const k = 1 - sim.sending / SEND;
    const from = ledgeY(floor);
    ctx.drawImage(ball(), sim.stations[r.col]!.x - 4, Math.round(from + (roomY(floor, levels, level(r.sub)) - from) * k) - 4);
  }
}

function drawTubes(ctx: Ctx, box: Paint, sim: HeightsSim, look: HeightsLook): void {
  const floor = sim.floorY;
  const [first, last] = [sim.stations[0]!, sim.stations[sim.stations.length - 1]!];
  const bottom = plateY(floor) - 11;
  const top = Math.max(38, bottom - 76);
  const left = first.x - first.w / 2 - 6;
  wall(box, left, last.x + last.w / 2 + 6 - left, top - 7, floor);
  sim.stations.forEach((s, i) => {
    const near = !look.cheer && i === sim.near;
    const [lit, trim] = KIND[TUBES[i]![1]!]!;
    const n = sim.slots[i]!;
    box(near ? GOLD : INK, s.x - 13, top - 1, 26, bottom - top + 2);
    box('#1d1638', s.x - 12, top, 24, bottom - top);
    box(lit, s.x - 12, bottom - 3, 24, 3);
    box(trim, s.x - 11, top + 1, 1, bottom - top - 5);
    const pitch = Math.min(10, (bottom - top - 5) / 6);
    for (let k = 0; k < n; k++) {
      const rising = sim.sending > 0 && sim.sentTo === i && k === n - 1 ? (sim.sending / SEND) * 14 : 0;
      ctx.drawImage(ball(), s.x + (k % 2 ? 1 : -10), Math.round(bottom - 12 - Math.floor(k / 2) * pitch + rising));
    }
    // The plate with the sublevel and its count
    box(INK, s.x - s.w / 2, plateY(floor) - 9, s.w, 18);
    box(near ? GOLD : '#c9b98a', s.x - s.w / 2 + 1, plateY(floor) - 8, s.w - 2, 16);
    box('#f6ecd0', s.x - s.w / 2 + 2, plateY(floor) - 7, s.w - 4, 14);
    pad(box, s.x, s.w, floor, near);
  });
}

/** How far a dot is from the middle of the sign, across and up. */
const DOT = { left: [-29, 0], top: [0, -23], bottom: [0, 23], right: [29, 0] } as const;

function drawSign(ctx: Ctx, box: Paint, sim: HeightsSim, look: HeightsLook): void {
  const floor = sim.floorY;
  const [cx, cy] = [Math.round(sim.w / 2), signY(floor)];
  const wide = sim.stations[3]!.x - sim.stations[0]!.x + 48;
  const roof = ledgeY(floor) - 12;
  wall(box, cx - wide / 2, wide, roof, floor);
  for (const dx of [-24, 20]) box(INK, cx + dx, cy + 20, 4, roof - cy - 20);
  box(INK, cx - 42, cy - 33, 84, 66);
  box(look.cheer ? GOLD : '#8a7ab0', cx - 41, cy - 32, 82, 64);
  box('#1d1638', cx - 38, cy - 29, 76, 58);
  SIDES.forEach((side, i) => {
    const s = sim.stations[i]!;
    const near = !look.cheer && i === sim.near;
    const [dx, dy] = DOT[side];
    const flat = dx === 0; // top and bottom dots sit side by side
    for (const k of [0, 1]) {
      const [x, y] = [cx + dx + (flat ? (k ? 7 : -7) : 0), cy + dy + (flat ? 0 : k ? 7 : -7)];
      const on = sim.slots[i]! > k;
      pixelDisc(ctx, x, y, 4, near && !on ? '#8a7a4a' : INK);
      pixelDisc(ctx, x, y, 3, on ? GOLD : '#33265c');
      if (on) box('#fffbe0', x - 1, y - 2, 2, 2);
    }
    // The wire from the switch to its side of the sign
    const wire = near ? GOLD : '#4a3d78';
    const up = roof + 4 + (i === 1 || i === 2 ? 4 : 0);
    box(wire, s.x, up, 1, ledgeY(floor) - up);
    box(INK, s.x - 13, plateY(floor) - 7, 26, 15);
    box(near ? GOLD : '#c9b98a', s.x - 12, plateY(floor) - 6, 24, 13);
    // An arrow that points to the side
    const y = plateY(floor);
    for (let k = 0; k < 5; k++) {
      if (side === 'left') box(INK, s.x - 5 + k, y - k, 1, k * 2 + 1);
      else if (side === 'right') box(INK, s.x + 5 - k, y - k, 1, k * 2 + 1);
      else box(INK, s.x - k, side === 'top' ? y - 4 + k : y + 4 - k, k * 2 + 1, 1);
    }
    if (side === 'left' || side === 'right') box(INK, s.x + (side === 'left' ? 0 : -5), y - 1, 6, 3);
    else box(INK, s.x - 1, side === 'top' ? y : y - 5, 3, 6);
    pad(box, s.x, 34, floor, near);
  });
}

/** An atom on its tile. The letters are HTML. */
function tile(box: Paint, x: number, y: number, period: number, glow: boolean): void {
  const face = ['#5d4a9c', '#2f6fb0', '#2c7a5c', '#a2542e', '#a23a62', '#6a3fa8'][period - 1]!;
  box(glow ? GOLD : INK, x - 18, y - 18, 36, 36);
  box(face, x - 16, y - 16, 32, 32);
  box('rgba(255, 255, 255, .35)', x - 16, y - 16, 32, 2);
  box('rgba(0, 0, 0, .3)', x - 16, y + 14, 32, 2);
}

/** Where the atom of a place is drawn: on its stand, or over Mr. Zorn's head while he carries it. */
export function tileAt(sim: HeightsSim, i: number): { x: number; y: number } {
  if (sim.held === i) return { x: Math.max(20, Math.min(sim.w - 20, Math.round(sim.x + PLAYER.w / 2))), y: tileY(sim.floorY) - 28 };
  return { x: sim.stations[i]!.x, y: tileY(sim.floorY) };
}

function drawStands(box: Paint, sim: HeightsSim, look: HeightsLook): void {
  const floor = sim.floorY;
  const [first, last] = [sim.stations[0]!, sim.stations[sim.stations.length - 1]!];
  const left = first.x - 40;
  const y = tileY(floor);
  wall(box, left, last.x + 40 - left, y - 26, floor);
  sim.stations.forEach((s, i) => {
    const near = !look.cheer && i === sim.near;
    box('#241a44', s.x - 20, y - 20, 40, 41);
    if (near && sim.held !== null) box(GOLD, s.x - 20, y - 20, 40, 1);
    // Bars that grow from the small end to the large end, as on the sign
    const n = sim.stations.length;
    const high = Math.round(5 + (i / (n - 1)) * 10);
    box(INK, s.x - 9, ledgeY(floor) - 2 - high, 18, high + 1);
    box('#c9b98a', s.x - 8, ledgeY(floor) - 1 - high, 16, high);
    pad(box, s.x, 40, floor, near);
  });
  const all = sim.order.map((symbol, i) => ({ symbol, i })).sort((a, b) => Number(a.i === sim.held) - Number(b.i === sim.held));
  for (const { symbol, i } of all) {
    const at = tileAt(sim, i);
    tile(box, at.x, at.y, atom(symbol).period, look.cheer || (!look.cheer && i === sim.held));
  }
}

export type HeightsLook = Look;

export function drawHeightsArena(ctx: Ctx, sim: HeightsSim, look: HeightsLook): void {
  const { w, h, floorY } = sim;
  const box = painter(ctx);
  const me = Math.round(sim.x + PLAYER.w / 2);
  ctx.imageSmoothingEnabled = false;
  drawCity(ctx, w, h, look.calm ? 0 : me / w - 0.5);
  if (sim.mode === 'orbitals') drawRooms(ctx, box, sim, look);
  else if (sim.mode === 'shorthand') drawTubes(ctx, box, sim, look);
  else if (sim.mode === 'valence') drawSign(ctx, box, sim, look);
  else drawStands(box, sim, look);
  drawStreet(ctx, h);

  const flap = Math.floor(look.time * 5) % 2;
  ctx.drawImage(gremlin(flap, sim.sinceDrop < 0.3), Math.round(sim.gremlinX - 24), Math.round(look.calm ? 0 : Math.sin(look.time * 4) * 2) - 3);

  const hop = look.cheer && !look.calm ? Math.abs(Math.sin(look.time * 9)) * 7 : 0;
  drawLouie(ctx, look.louie.x, floorY + 1 - hop, look.louie.facing, look.cheer ? 'bark' : look.louie.pose(look.time));
  for (const b of sim.bolts) ctx.drawImage(spark(Math.floor(look.time * 6) % 2), Math.round(b.x - 10), Math.round(b.y - 10));

  const pose: Pose = look.cheer ? 'thumb'
    : sim.hurt > 0 ? 'hit'
    : sim.sending > 0 ? 'rise'
    : sim.running ? (`run${Math.floor(sim.ticks / 6) % 4}` as Pose)
    : sim.held !== null ? 'rise'
    : Math.floor(look.time * 1.6) % 2 ? 'idle1' : 'idle0';
  ctx.globalAlpha = sim.safe > 0 && sim.hurt === 0 ? 0.6 : 1;
  drawZorn(ctx, me, floorY, sim.facing, pose, look.coat, look.goggles);
  ctx.globalAlpha = 1;
  drawPops(ctx, look, w);
}

/** The picture on the menu: a small tower with carbon's electrons at home. */
export function drawHeightsScene(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void {
  ctx.imageSmoothingEnabled = false;
  const box = painter(ctx);
  const floor = h - FLOOR;
  const half = w < 240 ? w : w * 0.5; // the words cover the right half on wide screens
  drawCity(ctx, w, h, 0);
  const [x, wide] = [Math.round(half * 0.4), Math.round(Math.min(half * 0.56, 112))];
  box(INK, x - 1, 13, wide + 2, floor - 13);
  box('#6b4a86', x, 14, wide, floor - 14);
  box('#8f6cab', x, 14, wide, 2);
  const size = Math.floor((wide - 22) / 4);
  const tall = Math.floor((floor - 22) / 3);
  const show: [Sub, number[]][] = [['1s', [2]], ['2s', [2]], ['2p', [1, 1, 0]], ['3s', [0]], ['3p', [0, 0, 0]]];
  for (const [sub, rooms] of show) {
    const y = floor - 3 - tall * level(sub) + 2;
    const [lit, trim] = KIND[sub[1]!]!;
    rooms.forEach((n, i) => {
      const left = x + 5 + (sub[1] === 's' ? 0 : size + 9 + i * (size + 1));
      box(INK, left, y, size, tall - 4);
      box(n ? lit : '#1d1638', left + 1, y + 1, size - 2, tall - 6);
      if (n) box(trim, left + 1, y + 1, size - 2, 1);
      const [mid, cy, long] = [left + Math.floor(size / 2), y + Math.floor(tall / 2) - 2, Math.min(13, tall - 11)];
      if (n) arrow(box, mid - (n > 1 ? 6 : 1), cy, long, true, '#ffffff');
      if (n > 1) arrow(box, mid + 4, cy, long, false, '#ffffff');
    });
  }
  ctx.drawImage(layers!.street, 0, floor);
  ctx.drawImage(gremlin(0, true), x + wide - 40, 3);
  ctx.drawImage(ball(), Math.round(half * 0.3), Math.round(floor * 0.55));
  drawZorn(ctx, half * 0.13, floor + 2, 1, 'thumb', look.coat, look.goggles);
  drawLouie(ctx, half * 0.13 + LOUIE_FOLLOW_GAP, floor + 3, 1, 'bark');
}

/** Where the name of each sublevel goes in the tower. */
export function subLabels(sim: HeightsSim): { sub: Sub; x: number; y: number }[] {
  const levels = level(sim.rooms[sim.rooms.length - 1]!.sub);
  return ORDER.filter((s) => sim.rooms.some((r) => r.sub === s)).map((sub) => {
    const { x, w } = sim.stations[sim.rooms.find((r) => r.sub === sub)!.col]!;
    // Beside the first room of the sublevel, in the gap the tower leaves for it.
    return { sub, x: x - w / 2 - (sim.w > 400 ? 12 : 6), y: roomY(sim.floorY, levels, level(sub)) };
  });
}
