import arcadeUrl from './assets/louie-arcade.png';
import { loadImage } from './scenery.ts';
// Louie, Mr. Zorn's dog and sidekick. Company only: Louie follows along, brings
// the hints and barks at good news, but never touches a particle or a spark.

type Ctx = CanvasRenderingContext2D;
export type LouiePose = 'stand0' | 'stand1' | 'run0' | 'run1' | 'run2' | 'run3' | 'bark' | 'hint';

const COLORS: Record<string, string> = {
  h: '#d99b68', o: '#ad633b', d: '#79432c', D: '#4b2a26', B: '#2b2027',
  k: '#141226', n: '#25232e', N: '#686574', e: '#493026', E: '#fff3dc',
  w: '#f9eee0', W: '#d8c5bb', v: '#a69291', r: '#3d68a0', R: '#83b0cc',
  t: '#e18a8c', p: '#fff8e0', l: '#8f97cc',
};
export const LOUIE_SIZE = { w: 48, h: 30 } as const;
export const LOUIE_FOLLOW_GAP = 42;
const { w: W, h: H } = LOUIE_SIZE;
const FEET = { x: 23, y: 28 };

// Long, low-slung chestnut-and-white dachshund. His broad white chest, long
// dark feathered ears and narrow forehead blaze make the reference dog
// recognizable even when he is only a few dozen pixels wide.
const BODY = [
  '....hhhhhwwwwwwohhhhhhh.......',
  '..hhoooowwwwwwoooooohhhhw.....',
  '.hoooooowwwwwwwoooooooowwww...',
  '.hooodowwwwwwwwwoooooowwwwww..',
  '.oooodowwwwwwwwwoooooowwwwww..',
  '.doooooowwwwwwwwoooooowwwwww..',
  '..doooodWWwwwwwooooodWWwwww...',
  '...dddddWWWWWWdooooodWWwww....',
  '.....d..vWWvWv.dddd.vWWv......',
];
const HEAD = [
  '......hhhwhhhh........',
  '....hhoooowohhh.......',
  '...hhoooddwooooh......',
  '..Dhoooodddwooooh.....',
  '.DddooooddooEeooh.....',
  '.DDddooooddoeBoooh....',
  'DDDDdoooddoooooohh....',
  'DBBDdoodddoooooohhhh..',
  'DBBDddooddoooooowoNnn.',
  'DBBDddooddoooooooodnnn',
  'DBDDddhooowwwodooodnn.',
  '.DDDDdhwwwwwwddddd....',
  '.DDDDdhwwwwW..........',
  '..DDDdhwwwW...........',
  '...DDhwwww............',
];
const HEAD_OPEN = [
  ...HEAD.slice(0, 10),
  'DBDDddhoowwwkkkktt....',
  '.DDDDdhwwwwkkttt......',
  '.DDDDdhwwwwwWttk......',
  '..DDDdhwwwWkk.........',
  '...DDhwwww............',
];
const NOTE = ['ppppppppp', 'plllllllp', 'ppppppppp', 'pllllpppp', 'ppppppppp', 'plllllppp', 'ppppppppp'];

/** Legs: [hip column, foot offset, height, far side]. Opposite legs trot together. */
type Leg = readonly [number, number, number, boolean];
const LEGS: Record<'stand' | 'run0' | 'run1' | 'run2' | 'run3', readonly Leg[]> = {
  stand: [[8, 1, 5, true], [26, 0, 5, true], [4, -1, 5, false], [23, 1, 5, false]],
  run0: [[8, 5, 4, true], [26, -5, 4, true], [4, -3, 5, false], [23, 4, 5, false]],
  run1: [[8, 0, 5, true], [26, -1, 5, true], [4, 1, 3, false], [23, -2, 3, false]],
  run2: [[8, -4, 5, true], [26, 3, 5, true], [4, 5, 4, false], [23, -5, 4, false]],
  run3: [[8, 0, 3, true], [26, 0, 3, true], [4, 0, 5, false], [23, 1, 5, false]],
};

const TAILS = {
  up: { rows: ['..ww.....', '.hWw.....', '.hoo.....', '.dooh....', '..dooh...', '..doodh..', '...doodh.', '....doddh', '.....ddd.'], x: 1, y: -7 },
  wag: { rows: ['ww.......', 'Who......', '.hoo.....', '..doo....', '...dooh..', '....doodh', '.....dddd'], x: 1, y: -4 },
  run: { rows: ['ww.........', 'Whoh.......', '.doohh.....', '..dooooh...', '....dooodhh', '.....dddddd'], x: 1, y: -3 },
};

const cache = new Map<LouiePose, HTMLCanvasElement>();
let arcade: HTMLImageElement | null = null;
export async function loadLouieArt(): Promise<void> {
  arcade = await loadImage(arcadeUrl);
  cache.clear();
}
const ARCADE_POSE: Record<LouiePose, readonly [number, number]> = {
  stand0: [0, 0], stand1: [0, -1],
  run0: [1, -1], run1: [0, 0], run2: [2, -1], run3: [2, 0],
  bark: [3, 0], hint: [0, 0],
};
function illustratedDog(pose: LouiePose): HTMLCanvasElement | null {
  if (!arcade) return null;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const [frame, lift] = ARCADE_POSE[pose];
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(arcade, frame * W, 0, W, H, 0, lift, W, H);
  if (pose === 'hint') {
    // The note stays connected to Louie's muzzle and has a dark outline.
    ctx.fillStyle = '#141226';
    ctx.fillRect(34, 16, 13, 10);
    ctx.fillStyle = '#fff8e0';
    ctx.fillRect(35, 17, 11, 8);
    ctx.fillStyle = '#8f97cc';
    ctx.fillRect(37, 19, 7, 1);
    ctx.fillRect(37, 21, 5, 1);
    ctx.fillRect(37, 23, 6, 1);
  }
  return canvas;
}

// Both of Louie's eyes are dark brown; mirroring the same sprite is enough.
// No smoothing, fractional coordinates, or semi-transparent pixels.
export function louieSprite(pose: LouiePose): HTMLCanvasElement {
  let c = cache.get(pose);
  if (c) return c;
  const painted = illustratedDog(pose);
  if (painted) { cache.set(pose, painted); return painted; }
  const running = pose === 'run0' || pose === 'run1' || pose === 'run2' || pose === 'run3';
  const grid = new Map<number, string>();
  const at = (x: number, y: number, ch: string): void => {
    if (ch !== '.' && x > 0 && y > 0 && x < W - 1 && y < H - 1) grid.set(y * W + x, COLORS[ch]!);
  };
  const stamp = (rows: readonly string[], x: number, y: number): void => rows.forEach((row, j) => [...row].forEach((ch, i) => at(x + i, y + j, ch)));
  const top = pose === 'run0' || pose === 'run2' ? 15 : 16;
  const tail = running ? TAILS.run : pose === 'stand0' ? TAILS.up : TAILS.wag;
  stamp(tail.rows, tail.x, top + tail.y);
  const legs = LEGS[running ? pose : 'stand'];
  for (const wanted of [true, false]) {
    for (const [x, offset, h, far] of legs) {
      if (far !== wanted) continue;
      for (let j = 0; j <= h; j++) {
        const foot = j === h;
        const start = 7 + x + Math.round(offset * j / h);
        for (let i = 0; i < (foot ? 5 : 3); i++) {
          const color = j >= h - 1 ? (far ? 'W' : 'w') : far ? 'd' : i === 0 ? 'd' : 'o';
          at(start + i, top + 6 + j, color);
        }
      }
    }
    if (wanted) stamp(BODY, 7, top);
  }

  const mouthOpen = pose === 'bark';
  const headY = mouthOpen ? 5 : top - 9;
  stamp(mouthOpen ? HEAD_OPEN : HEAD, 24, headY);
  // Blue collar and its small tag, visible against the white chest.
  stamp(['.rrR.', 'rrr..', '.R...'], 27, headY + 13);
  if (pose === 'hint') stamp(NOTE, 37, 17);

  c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = COLORS.k!;
  for (const key of grid.keys()) {
    const [x, y] = [key % W, Math.floor(key / W)];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) g.fillRect(x + dx, y + dy, 1, 1);
  }
  for (const [key, color] of grid) {
    g.fillStyle = color;
    g.fillRect(key % W, Math.floor(key / W), 1, 1);
  }
  cache.set(pose, c);
  return c;
}

/** Draw Louie with the middle of the paws at x, y. */
export function drawLouie(ctx: Ctx, x: number, y: number, facing: -1 | 1, pose: LouiePose): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing, 1);
  ctx.drawImage(louieSprite(pose), -FEET.x, -FEET.y);
  ctx.restore();
}

/** Where Louie is. Louie trots after Mr. Zorn and stops a step behind him. */
export class Louie {
  x: number;
  facing: -1 | 1 = 1;
  running = false;
  private stride = 0;

  constructor(x: number) {
    this.x = x;
  }

  /** `x` is the middle of Mr. Zorn, `facing` the way he looks, `w` the width of the arena. */
  step(x: number, facing: -1 | 1, w: number, dt: number): void {
    const margin = Math.max(FEET.x, W - FEET.x);
    const spot = Math.max(margin, Math.min(w - margin, x - facing * LOUIE_FOLLOW_GAP));
    const gap = spot - this.x;
    // Louie waits for a real gap before setting off, so small steps do not cause a jitter.
    if (Math.abs(gap) > 16) this.running = true;
    if (!this.running) {
      this.facing = facing;
      return;
    }
    const move = Math.min(Math.abs(gap), 200 * dt);
    this.facing = gap < 0 ? -1 : 1;
    this.x += this.facing * move;
    this.stride += dt;
    if (Math.abs(spot - this.x) < 1) {
      this.x = spot;
      this.running = false;
      this.facing = facing;
    }
  }

  pose(time: number): LouiePose {
    if (this.running) return (['run0', 'run1', 'run2', 'run3'] as const)[Math.floor(this.stride * 12) % 4]!;
    return Math.floor(time * 3) % 2 ? 'stand1' : 'stand0';
  }
}
