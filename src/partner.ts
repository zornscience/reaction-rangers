// The lab partner: a student the player puts together. Painted in code, so every
// mix of skin, hair and shirt fits. The white lab coat is the same for everybody.

import type { PartnerLook } from './closet.ts';

type Ctx = CanvasRenderingContext2D;
export type PartnerPose = 'stand' | 'cheer' | 'think';

const INK = '#141226';
/** Skin: main, shade, light. */
export const SKINS: readonly (readonly [string, string, string])[] = [
  ['#fbd6b8', '#dba582', '#ffeedd'], ['#efbd93', '#c98c62', '#ffdbb8'], ['#d99f6d', '#ae7444', '#f2c497'],
  ['#b87a4b', '#8b542e', '#d79c6d'], ['#8c5532', '#643820', '#ad7650'], ['#5f3824', '#402316', '#805239'],
];
export const SHADES: readonly (readonly [string, string])[] = [
  ['#2b2330', '#4d4157'], ['#4a2c1e', '#744a32'], ['#8a5128', '#b87840'], ['#d6a044', '#f3cf7d'], ['#b4462a', '#df7448'], ['#3f6fa8', '#78a8d8'],
];
/** Shirts in muted colors: a team in matching bright suits belongs to somebody else. */
export const TOPS: readonly (readonly [string, string])[] = [
  ['#7b8794', '#98a5b1'], ['#5f7f78', '#7fa098'], ['#8a6f5a', '#ab8f78'], ['#6d6a8f', '#8d8aae'], ['#7f8a55', '#a0ab74'], ['#94666e', '#b4868e'],
];
export const PARTNER_SIZE = { w: 34, h: 62 } as const;
const { w: W, h: H } = PARTNER_SIZE;
const FEET = { x: 16, y: 60 };

type Box = (x: number, y: number, w: number, h: number, c: string) => void;

/** Six hairstyles: short, curls, long, ponytail, locs, and a headscarf in the hair color. `behind` is painted before the head. */
const HAIR: readonly { behind?: (b: Box, c: readonly [string, string]) => void; front: (b: Box, c: readonly [string, string]) => void }[] = [
  { front: (b, [c, hi]) => { b(8, 4, 16, 3, c); b(7, 6, 18, 3, c); b(7, 9, 4, 4, c); b(20, 9, 4, 1, c); b(10, 5, 9, 1, hi); } },
  { front: (b, [c, hi]) => {
    for (const [x, y] of [[7, 3], [12, 1], [17, 2], [21, 4], [5, 7], [5, 11]] as const) { b(x, y, 6, 6, c); b(x + 1, y + 1, 2, 1, hi); }
    b(8, 6, 16, 3, c);
  } },
  { behind: (b, [c]) => { b(5, 8, 7, 20, c); b(19, 10, 5, 16, c); }, front: (b, [c, hi]) => { b(8, 3, 16, 4, c); b(6, 6, 7, 6, c); b(6, 12, 3, 14, c); b(20, 7, 5, 3, c); b(10, 4, 10, 1, hi); b(7, 13, 1, 10, hi); } },
  { behind: (b, [c, hi]) => { b(1, 7, 7, 6, c); b(0, 11, 5, 11, c); b(1, 12, 1, 7, hi); }, front: (b, [c, hi]) => { b(8, 3, 16, 4, c); b(7, 6, 6, 5, c); b(20, 7, 5, 2, c); b(10, 4, 10, 1, hi); b(6, 8, 2, 4, '#e8e4f0'); } },
  { behind: (b, [c]) => { for (const x of [5, 8, 11]) b(x, 9, 2, 17, c); for (const x of [20, 23]) b(x, 10, 2, 13, c); }, front: (b, [c, hi]) => { b(8, 2, 15, 5, c); b(6, 6, 7, 4, c); b(19, 6, 6, 3, c); for (const x of [6, 9]) b(x, 9, 2, 15, c); for (const x of [9, 13, 17, 21]) b(x, 3, 1, 3, hi); for (const x of [6, 9]) b(x, 20, 2, 1, '#ffcf3f'); } },
  { behind: (b, [c]) => b(6, 8, 18, 18, c), front: (b, [c, hi]) => { b(8, 2, 15, 4, c); b(6, 5, 19, 3, c); b(5, 8, 5, 15, c); b(23, 8, 2, 11, c); b(8, 21, 15, 5, c); b(10, 3, 9, 1, hi); b(6, 9, 1, 11, hi); b(10, 23, 10, 1, hi); } },
];

const cache = new Map<string, HTMLCanvasElement>();

export function partnerSprite(pose: PartnerPose, look: PartnerLook): HTMLCanvasElement {
  const key = [pose, look.skin, look.hair, look.shade, look.top].join();
  const old = cache.get(key);
  if (old) return old;
  const grid = new Map<number, string>();
  const b: Box = (x, y, w, h, c) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i > 0 && j > 0 && i < W - 1 && j < H - 1) grid.set(j * W + i, c);
  };
  const [skin, skinLo, skinHi] = SKINS[look.skin] ?? SKINS[0]!;
  const shade = SHADES[look.shade] ?? SHADES[0]!;
  const [top, topHi] = TOPS[look.top] ?? TOPS[0]!;
  const hair = HAIR[look.hair] ?? HAIR[0]!;
  const [coat, coatLo, coatHi] = ['#e6eaf6', '#b4bcd8', '#ffffff'];
  hair.behind?.(b, shade);
  // Legs and shoes
  b(10, 47, 5, 10, '#3a4468'); b(17, 47, 5, 10, '#3a4468'); b(10, 47, 1, 10, '#28304e'); b(17, 47, 1, 10, '#28304e');
  b(9, 56, 7, 4, '#f3f1f8'); b(16, 56, 8, 4, '#f3f1f8'); b(9, 59, 7, 1, '#8b90b0'); b(16, 59, 8, 1, '#8b90b0');
  // The coat, open over the shirt
  b(13, 22, 6, 5, skinLo);
  b(8, 26, 16, 23, coat); b(7, 28, 18, 19, coat); b(8, 27, 2, 21, coatLo); b(8, 47, 16, 2, coatLo); b(21, 27, 1, 20, coatHi);
  b(13, 26, 6, 15, top); b(14, 26, 2, 14, topHi); b(13, 40, 6, 7, '#3a4468'); b(12, 26, 1, 21, coatLo); b(19, 26, 1, 21, coatLo);
  b(14, 25, 4, 2, skin); b(20, 31, 3, 1, coatLo); b(21, 29, 1, 2, '#3d8fd0');
  b(20, 40, 4, 1, coatLo); b(9, 40, 3, 1, coatLo);
  // Head
  b(8, 6, 16, 14, skin); b(9, 5, 14, 17, skin); b(10, 21, 12, 2, skinLo); b(8, 9, 2, 10, skinLo); b(21, 8, 2, 4, skinHi); b(24, 13, 2, 3, skin); b(9, 13, 2, 4, skinLo);
  if (pose === 'cheer') { b(16, 12, 2, 1, INK); b(15, 13, 1, 1, INK); b(18, 13, 1, 1, INK); b(21, 12, 2, 1, INK); b(16, 17, 6, 3, '#7a2437'); b(16, 17, 6, 1, '#ffffff'); }
  else {
    const up = pose === 'think' ? -1 : 0;
    b(16, 11, 3, 4, '#ffffff'); b(21, 11, 2, 4, '#ffffff'); b(17, 12 + up, 2, 3, INK); b(22, 12 + up, 1, 3, INK);
    b(16, 9 + up, 3, 1, shade[0]); b(21, 9, 2, 1, shade[0]);
    if (pose === 'think') b(18, 18, 3, 1, skinLo); else { b(17, 18, 5, 1, '#7a3a3a'); b(16, 17, 1, 1, '#7a3a3a'); }
  }
  hair.front(b, shade);
  // Arms go on last, over the coat
  if (pose === 'cheer') {
    b(3, 14, 5, 15, coat); b(3, 14, 1, 15, coatLo); b(6, 26, 4, 5, coat); b(3, 10, 5, 4, skin); b(4, 8, 2, 2, skin);
    b(25, 14, 5, 15, coat); b(29, 14, 1, 15, coatLo); b(23, 26, 4, 5, coat); b(25, 10, 5, 4, skin); b(27, 8, 2, 2, skin);
  } else if (pose === 'think') {
    b(5, 28, 4, 16, coat); b(5, 28, 1, 16, coatLo); b(5, 44, 4, 4, skin);
    b(23, 28, 4, 9, coat); b(17, 34, 9, 3, coatLo); b(18, 25, 4, 10, coat); b(17, 20, 5, 4, skin);
  } else {
    b(5, 28, 4, 16, coat); b(5, 28, 1, 16, coatLo); b(5, 44, 4, 4, skin);
    b(23, 28, 4, 10, coat); b(16, 36, 11, 4, coat); b(16, 39, 11, 1, coatLo); b(13, 36, 3, 4, skin);
    // A clipboard, because somebody has to write things down
    b(12, 28, 9, 11, '#8a5a34'); b(13, 29, 7, 9, '#fff8e0'); b(14, 31, 5, 1, '#8f97cc'); b(14, 33, 4, 1, '#8f97cc'); b(14, 35, 5, 1, '#8f97cc'); b(15, 27, 3, 2, '#c5c9d8'); b(12, 37, 3, 3, skin);
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  g.fillStyle = INK;
  for (const k of grid.keys()) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) g.fillRect((k % W) + dx, Math.floor(k / W) + dy, 1, 1);
  for (const [k, c] of grid) {
    g.fillStyle = c;
    g.fillRect(k % W, Math.floor(k / W), 1, 1);
  }
  cache.set(key, canvas);
  return canvas;
}

/** Draw the partner with the feet at x, y. */
export function drawPartner(ctx: Ctx, x: number, y: number, facing: -1 | 1, pose: PartnerPose, look: PartnerLook): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing, 1);
  ctx.drawImage(partnerSprite(pose, look), -FEET.x, -FEET.y);
  ctx.restore();
}

/** The partner as an image address, for the cards. */
export const partnerImage = (pose: PartnerPose, look: PartnerLook): string => partnerSprite(pose, look).toDataURL();
