import { drawScenery } from './scenery.ts';
// Ion Harbor on the canvas: the harbor at dusk, the dock, the crane that weighs
// the ions, the crate, the hook launcher and the hanging ion plates. One art
// pixel per arena pixel. The formulas on the plates are HTML, laid over them.

import { drawPad, drawPops, drawSurge, drawZorn, gremlin, spark, sprite, type Ctx, type Look, type Pose } from './art.ts';
import { INK, blank, ditherSky, pixelDisc } from './backdrop.ts';
import { drawTextCentred } from './font.ts';
import { TOKEN_H, tokenWidth, type HarborSim } from './harborSim.ts';
import { IONS, type Cargo } from './ionic.ts';
import { LOUIE_FOLLOW_GAP, drawLouie } from './louie.ts';
import { FLOOR, PLAYER, seeded } from './sim.ts';

const SLIDE = { ships: 5, yard: 10 };
const DUSK = ['#17103a', '#291852', '#452262', '#682d64', '#8f3d5e', '#b35850'];
const STEEL = ['#0f0c26', '#8d93cf', '#5d64a8', '#454a88', '#30346a', '#1d1f48', '#0f0c26'];
/** A plate, its lit edge and its shaded edge. Cations are red and square, anions are blue with cut corners. */
const PLATE = { cation: ['#b9303f', '#ff9b8f', '#6d1629'], anion: ['#1f62b0', '#8fd0ff', '#123a70'] } as const;

type Paint = (color: string, x: number, y: number, w: number, h: number) => void;
const painter = (g: Ctx): Paint => (color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** Where the sky meets the water. */
const horizon = (h: number): number => Math.round((h - FLOOR) * 0.7);

function skyAndSea(w: number, h: number): HTMLCanvasElement {
  const g = blank(w, h);
  const box = painter(g);
  const sea = horizon(h);
  ditherSky(g, w, h, sea, DUSK);
  const rng = seeded(5);
  for (let i = 0; i < (w * sea) / 1500; i++) box(i % 3 ? '#8a6fb0' : '#f3dcff', rng() * w, rng() * sea * 0.45, 1, 1);
  const sun = Math.round(w * 0.2);
  pixelDisc(g, sun, sea - 6, 17, '#d98a56');
  pixelDisc(g, sun, sea - 6, 14, '#eeb06c');
  for (let i = 0; i < 6; i++) {
    const [x, y, len] = [rng() * w, sea * (0.45 + rng() * 0.4), 26 + rng() * 44];
    box('#7d3b66', x, y, len, 2);
    box('#9c4f69', x + 6, y - 2, len * 0.55, 2);
  }
  box('#123049', 0, sea, w, h - sea);
  for (let y = sea; y < h; y++) {
    const deep = (y - sea) / (h - sea);
    for (let n = 0; n < w / 26; n++) {
      const x = rng() * w;
      const glow = Math.abs(x - sun) < 15 + deep * 16;
      box(glow ? '#c47a58' : n % 3 ? '#1b4662' : '#2a6480', x, y, 4 + rng() * (6 + deep * 12), 1);
    }
  }
  return g.canvas;
}

const CARGO = [['#7e3148', '#a34b60'], ['#2f5f86', '#4781a8'], ['#7d5a2c', '#a47c42'], ['#2f6b58', '#48907a'], ['#54458c', '#7462b0']] as const;

function container(box: Paint, x: number, y: number, w: number, h: number, kind: number): void {
  const [base, hi] = CARGO[kind % CARGO.length]!;
  box(INK, x, y, w, h);
  box(base!, x + 1, y + 1, w - 2, h - 2);
  box(hi!, x + 1, y + 1, w - 2, 1);
  for (let i = 3; i < w - 2; i += 4) box(hi!, x + i, y + 3, 1, h - 5);
}

function ships(w: number, h: number): HTMLCanvasElement {
  const g = blank(w + SLIDE.ships * 2, h);
  const box = painter(g);
  const sea = horizon(h);
  const ship = (x: number, len: number, seed: number): void => {
    const rng = seeded(seed);
    for (let c = 0; c < Math.floor((len - 40) / 20); c++) {
      const tall = 1 + Math.floor(rng() * 3);
      for (let r = 0; r < tall; r++) container(box, x + 12 + c * 20, sea - 13 - r * 9, 20, 9, Math.floor(rng() * 5));
    }
    box(INK, x + len - 27, sea - 33, 18, 30);
    box('#8f88b8', x + len - 26, sea - 32, 16, 28);
    box('#ffd88a', x + len - 24, sea - 28, 12, 3);
    box('#b04a4a', x + len - 21, sea - 40, 6, 8);
    for (let r = 0; r < 12; r++) box(r === 0 ? '#6a4a78' : r > 8 ? '#5a2238' : '#2a2150', x + r, sea - 5 + r, len - r * 1.6, 1);
  };
  ship(Math.round(w * 0.5), Math.min(190, w * 0.48), 4);
  if (w > 360) ship(-46, 130, 9);
  return g.canvas;
}

/** Stacked containers and tall cranes at both ends of the dock. */
function yard(w: number, h: number): HTMLCanvasElement {
  const W = w + SLIDE.yard * 2;
  const g = blank(W, h);
  const box = painter(g);
  const floor = h - FLOOR;
  const tower = (x: number, dir: 1 | -1): void => {
    for (let y = 8; y < floor; y += 11) {
      for (let i = 0; i < 11; i++) box('#2c2450', x + (y % 2 ? i : 10 - i), y + i, 2, 1);
    }
    for (const dx of [0, 10]) {
      box('#0f0c26', x + dx - 1, 6, 5, floor - 6);
      box('#4c4380', x + dx, 6, 2, floor - 6);
    }
    const arm = w < 360 ? 46 : 92;
    box('#0f0c26', dir > 0 ? x - 8 : x + 20 - arm, 4, arm, 7);
    box('#4c4380', dir > 0 ? x - 8 : x + 20 - arm, 5, arm, 2);
  };
  tower(w < 360 ? 8 : 26, 1);
  tower(W - (w < 360 ? 22 : 40), -1);
  const rng = seeded(12);
  const wide = w < 360 ? 1 : 2;
  for (const right of [false, true]) {
    for (let c = 0; c < wide; c++) {
      const tall = 1 + Math.floor(rng() * 2) + (c === 0 ? 1 : 0);
      for (let r = 0; r < tall; r++) {
        const x = right ? W - 44 - c * 46 : -2 + c * 46;
        container(box, x, floor - 21 - r * 21, 46, 21, Math.floor(rng() * 5));
      }
    }
  }
  return g.canvas;
}

function dock(w: number): HTMLCanvasElement {
  const g = blank(w, FLOOR);
  const box = painter(g);
  box(INK, 0, 0, w, FLOOR);
  box('#ffe0a0', 0, 1, w, 1);
  box('#c98a4c', 0, 2, w, 3);
  box('#7d4d2c', 0, 5, w, 1);
  for (let x = 0; x < w; x += 20) {
    box('#8a5a38', x, 7, 19, FLOOR - 8);
    box('#a8724a', x, 7, 18, 1);
    box('#5f3a24', x, FLOOR - 3, 19, 2);
    box('#5f3a24', x + 5, 11 + (x % 3), 9, 1);
    box(INK, x + 2, 9, 1, 1);
    box(INK, x + 16, 9, 1, 1);
  }
  return g.canvas;
}

let layers: { key: string; back: HTMLCanvasElement; ships: HTMLCanvasElement; yard: HTMLCanvasElement; dock: HTMLCanvasElement } | null = null;
export function drawHarbor(ctx: Ctx, w: number, h: number, lean: number): void {
  const key = `${w}x${h}`;
  if (layers?.key !== key) layers = { key, back: skyAndSea(w, h), ships: ships(w, h), yard: yard(w, h), dock: dock(w) };
  if (!drawScenery(ctx, 'harbor', w, h, lean, 0.18)) {
    ctx.drawImage(layers.back, 0, 0);
    ctx.drawImage(layers.ships, Math.round(-SLIDE.ships - lean * 2 * SLIDE.ships), 0);
    ctx.drawImage(layers.yard, Math.round(-SLIDE.yard - lean * 2 * SLIDE.yard), 0);
  }
  ctx.drawImage(layers.dock, 0, h - FLOOR);
}

// The crane, the crate and the ions --------------------------------------------

/** Where the crane's sign hangs, for the formula that is laid over it. */
export const signSpot = (w: number, h: number): { x: number; y: number; w: number; h: number } => ({ x: w / 2, y: h - FLOOR - 84, w: 78, h: 24 });

const ball = (color: 'cation' | 'anion'): HTMLCanvasElement => sprite(`cargo${color}`, 13, 13, (set) => {
  const [base, hi, lo] = PLATE[color];
  for (let y = -6; y <= 6; y++) {
    for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x, y);
      if (d > 6.3) continue;
      set(x + 6, y + 6, d > 5.2 ? INK : (y === 0 && Math.abs(x) < 4) || (color === 'cation' && x === 0 && Math.abs(y) < 4) ? '#ffffff' : x + y < -4 ? hi : x + y > 4 ? lo : base);
    }
  }
});

/**
 * The Lopsided Crane: two trays on a beam. The beam is held level while the
 * student loads, so it never says who is ahead. `tilt` is set by a check:
 * -1 when the positive charge is greater, 1 when the negative charge is.
 */
function drawCrane(ctx: Ctx, x: number, floor: number, cargo: Cargo, tilt: number): void {
  const box = painter(ctx);
  const top = floor - 102;
  STEEL.forEach((c, i) => box(c, x - 7 + i * 2, top, 2, floor - top));
  const reach = 62;
  for (let i = -reach; i <= reach; i++) {
    const y = top + Math.round((i / reach) * tilt * 11);
    box(INK, x + i, y - 1, 1, 8);
    box('#f2b84b', x + i, y, 1, 6);
    box('#fff0b0', x + i, y, 1, 1);
    box((i + 200) % 12 < 6 ? '#4a3018' : '#b8722c', x + i, y + 3, 1, 3);
  }
  pixelDisc(ctx, x, top + 3, 6, INK);
  pixelDisc(ctx, x, top + 3, 4, '#a9b3e0');
  for (const side of ['cation', 'anion'] as const) {
    const s = side === 'cation' ? -1 : 1;
    const cx = x + s * (reach - 6);
    const y = top + Math.round(s * tilt * 10);
    const tray = y + 44;
    for (let i = 0; i < 38; i++) {
      const spread = Math.round((i / 38) * 19);
      box('#c9cdf0', cx - spread, y + 6 + i, 1, 1);
      box('#c9cdf0', cx + spread, y + 6 + i, 1, 1);
    }
    const n = cargo[side]?.n ?? 0;
    for (let i = 0; i < n; i++) ctx.drawImage(ball(side), cx - 19 + (i % 3) * 13, tray - 13 - Math.floor(i / 3) * 12);
    box(INK, cx - 23, tray - 1, 47, 7);
    box(PLATE[side][0], cx - 22, tray, 45, 5);
    box(PLATE[side][1], cx - 22, tray, 45, 1);
  }
  const sign = { ...signSpot(0, floor + FLOOR) };
  box(INK, x - sign.w / 2, sign.y - sign.h / 2, sign.w, sign.h);
  box('#f6ecd0', x - sign.w / 2 + 1, sign.y - sign.h / 2 + 1, sign.w - 2, sign.h - 2);
  box('#c9b98a', x - sign.w / 2 + 1, sign.y + sign.h / 2 - 3, sign.w - 2, 2);
}

function drawCrate(ctx: Ctx, x: number, floor: number, open: boolean, time: number): void {
  const box = painter(ctx);
  const [w, h] = [62, 34];
  const [left, top] = [x - w / 2, floor - h + 1];
  if (open) {
    box('#fff3b8', left + 6, top - 12, w - 12, 12);
    box('#ffe070', left + 2, top - 5, w - 4, 6);
    for (let i = 0; i < 9; i++) {
      const rise = (time * 26 + i * 9) % 42;
      box(i % 2 ? '#ffffff' : '#ffe14d', left + 5 + i * 6.4, top - 4 - rise, 2, 2);
    }
    for (let i = 0; i < 22; i++) box(i % 3 ? '#9a6436' : INK, left - 6 - Math.floor(i / 4), top - 20 + i, 5, 1); // the lid, swung back
  }
  box(INK, left, top, w, h);
  box('#a86f3c', left + 1, top + 1, w - 2, h - 2);
  for (let y = 8; y < h - 2; y += 8) box('#7a4a26', left + 1, top + y, w - 2, 1);
  for (const px of [left + 1, left + w - 8]) {
    box('#c98f52', px, top + 1, 7, h - 2);
    box('#7a4a26', px + 6, top + 1, 1, h - 2);
  }
  box('#e0ac6a', left + 1, top + 1, w - 2, 2);
  if (!open) {
    box(INK, x - 7, top + 6, 14, 20);
    box('#c9cdf0', x - 4, top + 8, 8, 2);
    box('#c9cdf0', x - 5, top + 9, 2, 5);
    box('#c9cdf0', x + 3, top + 9, 2, 5);
    box('#f2b84b', x - 6, top + 14, 12, 11);
    box('#fff0b0', x - 6, top + 14, 12, 1);
    box(INK, x - 1, top + 17, 2, 5);
  }
}

export function drawPlate(ctx: Ctx, side: 'cation' | 'anion', x: number, y: number, w: number): void {
  const box = painter(ctx);
  const [base, hi, lo] = PLATE[side];
  const [l, t] = [Math.round(x - w / 2), Math.round(y - TOKEN_H / 2)];
  // The hook it hangs from
  box('#c9cdf0', Math.round(x) - 1, t - 7, 2, 7);
  box(INK, Math.round(x) - 3, t - 3, 6, 3);
  const cut = side === 'anion' ? 3 : 0;
  box(INK, l + cut, t, w - cut * 2, TOKEN_H);
  box(INK, l, t + cut, w, TOKEN_H - cut * 2);
  box(lo, l + 1 + cut, t + 1, w - 2 - cut * 2, TOKEN_H - 2);
  box(lo, l + 1, t + 1 + cut, w - 2, TOKEN_H - 2 - cut * 2);
  box(base, l + 1 + cut, t + 1, w - 4 - cut * 2, TOKEN_H - 4);
  box(base, l + 1, t + 1 + cut, w - 4, TOKEN_H - 4 - cut * 2);
  box(hi, l + 1 + cut, t + 1, w - 4 - cut * 2, 2);
}

function drawCable(ctx: Ctx, w: number, y: number): void {
  const box = painter(ctx);
  box(INK, 0, y - 1, w, 4);
  box('#8d93cf', 0, y, w, 1);
  box('#454a88', 0, y + 1, w, 1);
}

/** How far Mr. Zorn stands to the left of the launcher he holds. */
const REACH = 13;

/** The launcher, upright in front of him, with his glove around it. */
function drawLauncher(ctx: Ctx, x: number, head: number): void {
  const box = painter(ctx);
  box(INK, x - 4, head - 4, 9, 40);
  box('#f2b84b', x - 3, head - 3, 7, 38);
  box('#fff0b0', x - 3, head - 3, 2, 38);
  box('#b8722c', x + 2, head - 3, 2, 38);
  box(INK, x - 5, head - 8, 11, 6);
  box('#c9cdf0', x - 4, head - 7, 9, 4);
  box('#4a3018', x - 3, head + 6, 7, 2);
  box(INK, x - 6, head + 25, 9, 7);
  box('#f0b48c', x - 5, head + 26, 7, 5);
}

function drawHook(ctx: Ctx, x: number, y: number, from: number): void {
  const box = painter(ctx);
  for (let i = y + 6; i < from; i += 3) box('#fff0b0', x, i, 1, 2);
  box(INK, x - 5, y - 6, 11, 11);
  box('#ffffff', x - 1, y - 5, 3, 9);
  box('#c9cdf0', x - 4, y - 3, 2, 5);
  box('#c9cdf0', x + 3, y - 3, 2, 5);
  box('#c9cdf0', x - 4, y + 1, 9, 2);
}

export interface HarborLook extends Look {
  tilt: number;
}

export function drawHarborArena(ctx: Ctx, sim: HarborSim, look: HarborLook): void {
  const { w, h, floorY } = sim;
  const mid = Math.round(w / 2);
  const me = Math.round(sim.x + PLAYER.w / 2);
  const head = floorY - PLAYER.h;
  ctx.imageSmoothingEnabled = false;
  drawHarbor(ctx, w, h, look.calm ? 0 : me / w - 0.5);
  drawCrane(ctx, mid, floorY, sim.cargo, look.tilt);
  drawCrate(ctx, mid, floorY, look.cheer, look.time);

  const flap = Math.floor(look.time * 5) % 2;
  ctx.drawImage(gremlin(flap, sim.sinceDrop < 0.3), Math.round(sim.gremlinX - 24), Math.round(look.calm ? 0 : Math.sin(look.time * 4) * 2));

  for (const lane of [0, 1] as const) drawCable(ctx, w, sim.laneY(lane) - TOKEN_H / 2 - 9);
  // The ion the hook would catch from here has a gold outline.
  const aim = sim.shot || look.cheer || sim.judge.overload ? null : sim.aim;
  if (aim) painter(ctx)('#ffcf3f', Math.round(aim.x - aim.w / 2) - 3, Math.round(sim.laneY(aim.lane) - TOKEN_H / 2) - 3, aim.w + 6, TOKEN_H + 6);
  for (const t of sim.tokens) drawPlate(ctx, t.ion.charge > 0 ? 'cation' : 'anion', t.x, sim.laneY(t.lane), t.w);

  const hop = look.cheer && !look.calm ? Math.abs(Math.sin(look.time * 9)) * 7 : 0;
  drawLouie(ctx, look.louie.x, floorY + 1 - hop, look.louie.facing, look.cheer ? 'bark' : look.louie.pose(look.time));

  for (const s of sim.sparks) ctx.drawImage(spark(look.calm ? 0 : Math.floor(look.time * 12) % 4), Math.round(s.x - 10), Math.round(s.y - 10));

  // A faint line of dots shows where the hook will go.
  if (!sim.shot && !look.cheer) {
    ctx.fillStyle = 'rgba(255, 240, 176, .55)';
    for (let y = head - 16; y > sim.laneY(1) + TOKEN_H / 2; y -= 7) ctx.fillRect(me, y, 1, 3);
  }
  if (sim.shot) drawHook(ctx, Math.round(sim.shot.x), Math.round(sim.shot.y), head - 8);
  if (sim.judge.overload) drawPad(ctx, sim.judge.overload.x, floorY, look.time);
  const pose: Pose = look.cheer ? 'thumb'
    : sim.hurt > 0 ? 'hit'
    : sim.running ? (`run${Math.floor(sim.ticks / 6) % 4}` as Pose)
    : Math.floor(look.time * 1.6) % 2 ? 'idle1' : 'idle0';
  ctx.globalAlpha = sim.safe > 0 && sim.hurt === 0 ? 0.6 : 1;
  drawZorn(ctx, me - REACH, floorY, sim.facing, pose, look.coat, look.goggles);
  drawLauncher(ctx, me, head);
  ctx.globalAlpha = 1;
  if (sim.judge.overload) drawSurge(ctx, me, floorY, w, sim.judge.overload, look.time);
  drawPops(ctx, look, w);
}

/** The picture on the menu. */
export function drawHarborScene(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void {
  ctx.imageSmoothingEnabled = false;
  drawHarbor(ctx, w, h, 0);
  const floor = h - FLOOR;
  const half = w < 240 ? w : w * 0.5; // the words cover the right half on wide screens
  drawCable(ctx, w, 10);
  for (const [id, at, text] of [['Na', 0.3, 'Na'], ['Cl', 0.53, 'Cl']] as const) {
    const x = Math.round(half * at);
    const ion = IONS.get(id)!;
    drawPlate(ctx, ion.charge > 0 ? 'cation' : 'anion', x, 32, tokenWidth(ion) + 4);
    drawTextCentred(ctx, text, x - 4, 29, '#ffffff');
    drawTextCentred(ctx, ion.charge > 0 ? '+' : '−', x + 9, 25, '#ffffff');
  }
  drawCrate(ctx, Math.round(half * 0.78), floor, true, 0.7);
  ctx.drawImage(gremlin(0, true), Math.round(half * 0.78 - 24), 1);
  const x = Math.round(half * 0.14);
  drawZorn(ctx, x, floor + 2, 1, 'thumb', look.coat, look.goggles);
  drawLouie(ctx, half * 0.14 + LOUIE_FOLLOW_GAP, floor + 3, 1, 'bark');
}
