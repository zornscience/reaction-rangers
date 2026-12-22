// Louie, Mr. Zorn's dog and sidekick. Company only: Louie follows along, brings
// the hints and barks at good news, but never touches a particle or a spark.

type Ctx = CanvasRenderingContext2D;
export type LouiePose = 'stand0' | 'stand1' | 'run0' | 'run1' | 'bark' | 'hint';

const COLORS: Record<string, string> = {
  h: '#d98b52', o: '#b0602f', d: '#7c4124', D: '#542b1a', k: '#141226', n: '#141226', w: '#fffaf0', W: '#d6cbd0', r: '#e8323f', t: '#ff7f96', p: '#fff8e0', l: '#8f97cc',
};
/** One pale blue eye and one brown. Which one shows depends on the side Louie turns to us. */
const EYES = { 1: '#8fd0ff', [-1]: '#5a2c14' } as const;
const W = 44;
const H = 30;
const FEET = { x: 18, y: 28 }; // the middle of the paws in the picture

// A long-haired dachshund: red-brown with a dark saddle and ears, and white patches.
const BODY = [
  '...hhhhwwwwwwddddddhhhh.....',
  '..hooowwwwwwwwdddddooohh....',
  '..ooowwwoowwwwwodddooohww...',
  '..ooowwwoowwwwwoooooohwww...',
  '..oooowwwwwwwwoooooohwwww...',
  '..doooowwwwwwoooooohwwwww...',
  '...ddoooWWWWdoooooodWwww....',
  '....d.dd.W.Wd.dd.ddWWW......',
];
const HEAD = [
  '....hwwhh......',
  '...hoowwoh.....',
  '..DdoooooEo....',
  '.DDddoooEkoo...',
  '.DDDdoooooowwnn',
  'DDDDdoooooooonn',
  'DdDDdhooooooww.',
  'DdDDhwwwwwww...',
  'DDdDwwww.......',
  '.DD.wwrr.......',
  '..D..wrr.......',
];
const HEAD_OPEN = [...HEAD.slice(0, 6), 'DdDDdhoooo.....', 'DdDDhwwtttt....', 'DDdDwwwwwtt....', '.DD.wwrr.......', '..D..wrr.......'];
const NOTE = ['ppppppppp', 'plllllllp', 'ppppppppp', 'pllllpppp', 'ppppppppp', 'plllllppp', 'ppppppppp'];

/** Legs as [x, width, height, far] from the bottom of the body. The paws are white. */
const LEGS: Record<'stand' | 'run0' | 'run1', readonly (readonly [number, number, number, boolean])[]> = {
  stand: [[9, 3, 5, true], [25, 3, 5, true], [4, 4, 5, false], [20, 4, 5, false]],
  run0: [[1, 4, 3, true], [28, 4, 3, true], [3, 4, 4, false], [25, 4, 4, false]],
  run1: [[11, 3, 4, true], [17, 3, 4, true], [7, 4, 5, false], [21, 4, 5, false]],
};
/** The feathered tail, as a stamp and where it goes against the body. */
const TAILS = {
  run: { rows: ['ddho..', 'hhooo.', '.ddooo'], x: -3, y: -1 },
  stand0: { rows: ['hh....', 'dho...', 'dhoo..', '.dhoo.', '..doo.'], x: -2, y: -4 },
  stand1: { rows: ['..hh..', '.dho..', '.dho..', '.dhoo.', '..dho.'], x: -1, y: -5 },
};

const cache = new Map<string, HTMLCanvasElement>();

export function louieSprite(pose: LouiePose, side: -1 | 1): HTMLCanvasElement {
  let c = cache.get(pose + side);
  if (c) return c;
  const running = pose === 'run0' || pose === 'run1';
  const grid = new Map<number, string>();
  const at = (x: number, y: number, ch: string): void => {
    if (ch !== '.' && x > 0 && y > 0 && x < W - 1 && y < H - 1) grid.set(y * W + x, ch === 'E' ? EYES[side] : COLORS[ch]!);
  };
  const stamp = (rows: readonly string[], x: number, y: number): void => rows.forEach((row, j) => [...row].forEach((ch, i) => at(x + i, y + j, ch)));
  const top = pose === 'run0' ? 15 : 16;
  const tail = TAILS[running ? 'run' : pose === 'stand0' ? 'stand0' : 'stand1'];
  stamp(tail.rows, 3 + tail.x, top + tail.y);
  const legs = LEGS[running ? pose : 'stand'];
  for (const wanted of [true, false]) {
    for (const [x, w, h, far] of legs) {
      if (far !== wanted) continue;
      for (let j = 0; j <= h; j++) for (let i = 0; i < w + (j === h ? 1 : 0); i++) at(x + 1 + i, top + 6 + j, j >= h - 1 ? (far ? 'W' : 'w') : far ? 'd' : 'o');
    }
    if (wanted) stamp(BODY, 2, top);
  }
  const mouthOpen = pose === 'bark';
  stamp(mouthOpen ? HEAD_OPEN : HEAD, 22, mouthOpen ? 6 : pose === 'run1' ? 9 : 8);
  if (pose === 'hint') stamp(NOTE, 33, 14);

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
  cache.set(pose + side, c);
  return c;
}

/** Draw Louie with the middle of the paws at x, y. */
export function drawLouie(ctx: Ctx, x: number, y: number, facing: -1 | 1, pose: LouiePose): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing, 1);
  ctx.drawImage(louieSprite(pose, facing), -FEET.x, -FEET.y);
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
