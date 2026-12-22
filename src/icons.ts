// Small pixel icons as SVG squares, so they stay sharp at any size.

const ART = {
  heart: ['.XX...XX.', 'XooX.XooX', 'XowoXoooX', 'XoooooooX', 'XoooooooX', '.XoooooX.', '..XoooX..', '...XoX...', '....X....'],
  pause: ['XXX.XXX', 'XXX.XXX', 'XXX.XXX', 'XXX.XXX', 'XXX.XXX', 'XXX.XXX', 'XXX.XXX'],
  left: ['....XX', '...XXX', '..XXXX', '.XXXXX', 'XXXXXX', '.XXXXX', '..XXXX', '...XXX', '....XX'],
  right: ['XX....', 'XXX...', 'XXXX..', 'XXXXX.', 'XXXXXX', 'XXXXX.', 'XXXX..', 'XXX...', 'XX....'],
  jump: ['....X....', '...XXX...', '..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', '...XXX...', '...XXX...', '...XXX...'],
  star: ['.....X.....', '....XwX....', '....XwX....', 'XXXXXoXXXXX', 'XwwooooooX.', '.XXoooooXX.', '..XoooooX..', '.XoooooooX.', '.XooXXXooX.', 'XooX...XooX', 'XXX.....XXX'],
  wrench: ['.XX...XX.', 'XX....XX.', 'XX...XXXX', 'XXXXXXXXX', '.XXXXXXX.', '.XXXX....', 'XXXX.....', 'XXX......', 'XX.......'],
} as const;

/** X takes the text color, o the --fill color and w white. */
export function icon(name: keyof typeof ART, kind = ''): string {
  const rows = ART[name];
  const path = (ch: string): string => rows.flatMap((row, y) => [...row].map((c, x) => (c === ch ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" class="pix ${kind}" aria-hidden="true" shape-rendering="crispEdges"><path d="${path('X')}"/><path class="fill" d="${path('o')}"/><path class="shine" d="${path('w')}"/></svg>`;
}
