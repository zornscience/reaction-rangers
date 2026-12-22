// Louie, Mr. Zorn's dog and sidekick. Company only: Louie follows along, brings
// the hints and barks at good news, but never touches a particle or a spark.

type Ctx = CanvasRenderingContext2D;
export type LouiePose = 'stand0' | 'stand1' | 'run0' | 'run1' | 'bark' | 'hint';

const COLORS: Record<string, string> = {
  h: '#d98a50', o: '#b5622f', d: '#74371c', k: '#141226', n: '#141226', c: '#2f7fe0', y: '#ffd34a', t: '#ff7f96', w: '#ffffff', p: '#fff8e0', l: '#8f97cc',
};
const W = 42;
const H = 27;
const FEET = { x: 17, y: 25 }; // the middle of the paws in the picture

const BODY = [
  '...ohhhhhhhhhhhhhhhhhhho....',
  '..ohhoooooooooooooooooooo...',
  '..oooooooooooooooooooooooo..',
  '..oooooooooooooooooooooooo..',
  '..ooooooooooooooooooooooo...',
  '...dddddddddddddddddddoo....',
];
const HEAD = [
  '...hhhh.......',
  '..hhoooo......',
  '.ddooowkoo....',
  'dddooookkoooo.',
  'dddooooooooonn',
  'dddoooooooookn',
  'dddooooooddd..',
  '.d.ccycc......',
];
const HEAD_OPEN = [...HEAD.slice(0, 6), 'dddoooooo.....', '.d.oootttt....', '...ccycoo.....'];
const NOTE = ['ppppppppp', 'plllllllp', 'ppppppppp', 'pllllpppp', 'ppppppppp', 'plllllppp', 'ppppppppp'];

/** Legs as [x, width, height, dark] from the bottom of the body: far legs first. */
const LEGS: Record<'stand' | 'run0' | 'run1', readonly (readonly [number, number, number, boolean])[]> = {
  stand: [[8, 3, 5, true], [25, 3, 5, true], [4, 3, 5, false], [21, 3, 5, false]],
  run0: [[1, 4, 3, true], [28, 4, 3, true], [3, 4, 4, false], [25, 4, 4, false]],
  run1: [[10, 3, 4, true], [17, 3, 4, true], [7, 3, 5, false], [21, 3, 5, false]],
};

const cache = new Map<LouiePose, HTMLCanvasElement>();

export function louieSprite(pose: LouiePose): HTMLCanvasElement {
  let c = cache.get(pose);
  if (c) return c;
  const grid = new Map<number, string>();
  const at = (x: number, y: number, ch: string): void => {
    if (ch !== '.' && x > 0 && y > 0 && x < W - 1 && y < H - 1) grid.set(y * W + x, COLORS[ch]!);
  };
  const stamp = (rows: readonly string[], x: number, y: number): void => rows.forEach((row, j) => [...row].forEach((ch, i) => at(x + i, y + j, ch)));
  const legs = LEGS[pose === 'run0' || pose === 'run1' ? pose : 'stand'];
  const top = pose === 'run0' ? 13 : 14;
  for (const dark of [true, false]) {
    for (const [x, w, h, far] of legs) {
      if (far !== dark) continue;
      for (let j = 0; j <= h; j++) for (let i = 0; i < w + (j === h ? 1 : 0); i++) at(x + i, top + 6 + j - 1, far ? 'd' : 'o');
    }
  }
  // The tail: up to wag, level in a run
  const tail = pose === 'run0' || pose === 'run1' ? [[2, 1], [1, 0], [1, -1]] : pose === 'stand0' ? [[3, 0], [2, -1], [1, -2], [1, -3]] : [[3, 0], [3, -1], [3, -2], [4, -3], [4, -4]];
  for (const [x, y] of tail) {
    at(x!, top + y!, 'o');
    at(x! + 1, top + y!, 'o');
  }
  stamp(BODY, 1, top);
  stamp(pose === 'bark' ? HEAD_OPEN : HEAD, 21, pose === 'bark' ? 5 : pose === 'run1' ? 8 : 7);
  if (pose === 'hint') stamp(NOTE, 31, 13);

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
    const spot = Math.max(22, Math.min(w - 22, x - facing * 34));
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
    if (this.running) return Math.floor(this.stride * 9) % 2 ? 'run1' : 'run0';
    return Math.floor(time * 3) % 2 ? 'stand1' : 'stand0';
  }
}
