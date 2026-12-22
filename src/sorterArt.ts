// Reaction Sorter on the canvas: the board, the cables, the gates with the cards
// sent to them, the Gremlin and his sparks. One art pixel per arena pixel. The
// place behind it all comes from the world. The words on the board and the signs
// are HTML, laid over the picture.

import { drawPops, drawZorn, gremlin, spark, type Ctx, type Look, type Pose } from './art.ts';
import { INK } from './backdrop.ts';
import { drawTextCentred } from './font.ts';
import { drawLouie } from './louie.ts';
import { PLAYER } from './sim.ts';
import { SEND, type SorterSim } from './sorterSim.ts';

/** The widest the board gets. On a narrow arena it leaves 6 pixels at each side. */
export const BOARD_W = 330;
const BOARD_H = 34;
/** A gate's height over the floor, and the height of its sign. */
const GATE_H = 122;
const SIGN_H = 20;

export const signY = (floor: number): number => floor - GATE_H + 3 + SIGN_H / 2;
/** The middle of the board: halfway between the Gremlin and the gates. */
export const boardY = (floor: number): number => Math.round((42 + floor - GATE_H - 4) / 2);

/** What a world gives: its background and its colors. */
export interface Place {
  /** Draw everything behind the gates, and the floor. `lean` runs from -0.5 to 0.5 as Mr. Zorn walks; `done` from 0 to 1 over the stage. */
  background(ctx: Ctx, w: number, h: number, lean: number, done: number): void;
  /** What runs down a cable, and the cable while something does. */
  bright: string;
  /** A gate: its face, light edge and dark edge. */
  gate: readonly [string, string, string];
}

export type Paint = (color: string, x: number, y: number, w: number, h: number) => void;
export const painter = (g: Ctx): Paint => (color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

export interface SorterLook extends Look {
  /** How much of the stage is finished, 0 to 1. */
  done: number;
  /** How far the power is back after a right check, 0 to 1. */
  power: number;
}

/** One cable: down from the board, across, and down into the gate. Returns the point a part of the way along. */
function cable(box: Paint | null, from: number, top: number, to: number, bottom: number, color: string, t = 0): { x: number; y: number } {
  const mid = Math.round((top + bottom) / 2);
  const [a, b] = [Math.min(from, to), Math.max(from, to)];
  if (box) {
    for (const [c, k] of [[INK, 1], [color, 0]] as const) {
      box(c, from - k, top, 2 + 2 * k, mid - top + 1);
      box(c, a - k, mid - k, b - a + 2 + 2 * k, 2 + 2 * k);
      box(c, to - k, mid, 2 + 2 * k, bottom - mid);
    }
  }
  const lengths = [mid - top, b - a, bottom - mid];
  let d = t * (lengths[0]! + lengths[1]! + lengths[2]!);
  if (d <= lengths[0]!) return { x: from, y: top + d };
  d -= lengths[0]!;
  if (d <= lengths[1]!) return { x: from + Math.sign(to - from) * d, y: mid };
  return { x: to, y: mid + d - lengths[1]! };
}

function gate(box: Paint, ctx: Ctx, x: number, w: number, floor: number, cards: readonly number[], near: boolean, power: number, place: Place): void {
  const [face, hi, lo] = place.gate;
  const top = floor - GATE_H;
  const l = x - Math.floor(w / 2);
  box(INK, l, top, w, GATE_H + 1);
  box(face, l + 1, top + 1, w - 2, GATE_H);
  box(hi, l + 1, top + 1, w - 2, 2);
  box(hi, l + 1, top + 1, 2, GATE_H);
  box(lo, l + w - 3, top + 3, 2, GATE_H - 2);
  // The doorway is dark, so Mr. Zorn stands out in front of it.
  const door = floor - 70;
  box(INK, l + 6, door, w - 12, 71);
  box('#1b1a3c', l + 8, door + 2, w - 16, 69);
  for (let y = door + 8; y < floor - 4; y += 9) box('#25244e', l + 8, y, w - 16, 2);
  // The sign.
  const s = top + 3;
  box(INK, l + 3, s, w - 6, SIGN_H);
  box(near ? '#ffcf3f' : '#a9b0d8', l + 4, s + 1, w - 8, SIGN_H - 2);
  box('#f6f0dc', l + 5, s + 2, w - 10, SIGN_H - 4);
  // Four sockets. Each card that was sent here fills one with its number.
  const step = Math.min(18, Math.floor((w - 10) / 4));
  for (let i = 0; i < 4; i++) {
    const [cx, cy] = [Math.round(x + (i - 1.5) * step), top + 38];
    const card = cards[i];
    box(INK, cx - 7, cy - 7, 14, 15);
    box(card === undefined ? lo : power > 0 ? '#7df0a8' : '#ffe14d', cx - 6, cy - 6, 12, 13);
    if (card === undefined) box(INK, cx - 2, cy - 1, 4, 3);
    else {
      box('#ffffff', cx - 6, cy - 6, 12, 1);
      drawTextCentred(ctx, String(card + 1), cx, cy - 3, INK);
    }
  }
  if (near) for (let i = 0; i < 4; i++) box('#ffcf3f', x - 4 + i, door - 5 + i, 8 - i * 2, 1);
}

export function drawSorterArena(ctx: Ctx, sim: SorterSim, look: SorterLook, place: Place): void {
  const { w, h, floorY } = sim;
  const box = painter(ctx);
  const me = Math.round(sim.x + PLAYER.w / 2);
  ctx.imageSmoothingEnabled = false;
  place.background(ctx, w, h, look.calm ? 0 : me / w - 0.5, look.done);

  const near = look.cheer ? -1 : sim.near;
  const middle = boardY(floorY);
  const [bw, top] = [Math.min(BOARD_W, w - 12), middle - BOARD_H / 2];
  const plug = (i: number): number => Math.round(w / 2 + (i - (sim.gates.length - 1) / 2) * 16);
  const [from, to] = [top + BOARD_H, floorY - GATE_H];
  // The cable to the gate he is at lies on top.
  const order = sim.gates.map((_, i) => i).sort((a, b) => Number(a === near) - Number(b === near));
  for (const i of order) {
    const live = look.cheer ? look.power > 0 : i === near || sim.sending?.gate === i;
    cable(box, plug(i), from, sim.gates[i]!.x, to, live ? place.bright : '#4d5388');
  }
  sim.gates.forEach((g, i) => gate(box, ctx, g.x, g.w, floorY, sim.placed.flatMap((p, c) => (p === i ? [c] : [])), i === near, look.power, place));

  // The board.
  const left = Math.round(w / 2 - bw / 2);
  box(INK, left, top, bw, BOARD_H);
  box('#8f97d6', left + 1, top + 1, bw - 2, BOARD_H - 2);
  box('#454c8a', left + 3, top + BOARD_H - 3, bw - 4, 2);
  box(INK, left + 4, top + 4, bw - 8, BOARD_H - 8);
  box('#10243a', left + 5, top + 5, bw - 10, BOARD_H - 10);
  for (const x of [left + 1, left + bw - 3]) for (const y of [top + 1, top + BOARD_H - 3]) box('#ffffff', x, y, 2, 2);

  const run = (gateAt: number, t: number): void => {
    const p = cable(null, plug(gateAt), from, sim.gates[gateAt]!.x, to, '', t);
    box(INK, p.x - 3, p.y - 3, 8, 8);
    box(place.bright, p.x - 2, p.y - 2, 6, 6);
    box('#ffffff', p.x - 1, p.y - 1, 3, 3);
  };
  if (sim.sending) run(sim.sending.gate, 1 - sim.sending.left / SEND);
  else if (look.cheer && look.power < 1) sim.gates.forEach((_, i) => run(i, look.power));

  const flap = Math.floor(look.time * 5) % 2;
  ctx.drawImage(gremlin(flap, sim.sinceDrop < 0.3), Math.round(sim.gremlinX - 24), Math.round(look.calm ? 0 : Math.sin(look.time * 4) * 2));

  const hop = look.cheer && !look.calm ? Math.abs(Math.sin(look.time * 9)) * 7 : 0;
  drawLouie(ctx, look.louie.x, floorY + 1 - hop, look.louie.facing, look.cheer ? 'bark' : look.louie.pose(look.time));
  for (const s of sim.sparks) ctx.drawImage(spark(look.calm ? 0 : Math.floor(look.time * 12) % 4), Math.round(s.x - 10), Math.round(s.y - 10));

  const pose: Pose = look.cheer ? 'thumb'
    : sim.hurt > 0 ? 'hit'
    : sim.sending ? 'rise'
    : sim.running ? (`run${Math.floor(sim.ticks / 6) % 4}` as Pose)
    : Math.floor(look.time * 1.6) % 2 ? 'idle1' : 'idle0';
  ctx.globalAlpha = sim.safe > 0 && sim.hurt === 0 ? 0.6 : 1;
  drawZorn(ctx, me, floorY - (sim.sending && !look.calm ? 4 : 0), sim.facing, pose, look.coat, look.goggles);
  ctx.globalAlpha = 1;
  drawPops(ctx, look, w);
}
