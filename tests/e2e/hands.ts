// Real key presses and emulated touches, shared by the browser tests.

import type { CDPSession, Page } from '@playwright/test';

export const STAGE_SECONDS = 260;

export interface Hands { move(dir: number, jump: boolean): Promise<void>; toss(k: string): Promise<void>; check(): Promise<void>; next(): Promise<void> }

export function keys(page: Page): Hands {
  const down = new Set<string>();
  const want = async (key: string, on: boolean): Promise<void> => {
    if (on === down.has(key)) return;
    if (on) down.add(key); else down.delete(key);
    await (on ? page.keyboard.down(key) : page.keyboard.up(key));
  };
  return {
    async move(dir, jump) {
      await want('ArrowLeft', dir < 0);
      await want('ArrowRight', dir > 0);
      await want('Space', jump);
    },
    toss: (k) => page.keyboard.press({ p: '1', n: '2', e: '3' }[k]!),
    check: () => page.keyboard.press('Enter'),
    next: () => page.keyboard.press('Enter'),
  };
}

export async function thumbs(page: Page): Promise<Hands> {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  const at = async (sel: string) => {
    const b = (await page.locator(sel).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const spots = { left: await at('[data-pad=left]'), right: await at('[data-pad=right]'), jump: await at('[data-pad=jump]') };
  let held = false;
  let now = '0false'; // nothing held yet
  const hands: Hands = {
    async move(dir, jump) {
      const key = `${dir}${jump}`;
      if (key === now) return;
      now = key;
      const touchPoints = [
        ...(dir ? [{ ...(dir < 0 ? spots.left : spots.right), id: 1 }] : []),
        ...(jump ? [{ ...spots.jump, id: 2 }] : []),
      ];
      if (held) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      held = touchPoints.length > 0;
      if (touchPoints.length) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    },
    async toss(k) {
      await hands.move(0, false);
      await page.tap(`#toss-${k}`);
    },
    check: () => page.tap('#check'),
    next: () => page.tap('#next'),
  };
  return hands;
}
