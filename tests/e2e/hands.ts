// Real key presses and emulated touches, shared by the browser tests.

import { expect, type CDPSession, type Page } from '@playwright/test';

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

/**
 * Lets go of everything every second and a half, as a person does. After a hint
 * the game waits for a fresh press, and a held button is not one.
 */
export function breather(hands: Hands): () => Promise<void> {
  let last = Date.now();
  return async () => {
    if (Date.now() - last < 1500) return;
    last = Date.now();
    await hands.move(0, false);
  };
}

/** Answer the number asked for before a build, if one is up. */
export async function callIt(page: Page, press: (sel: string) => Promise<void>): Promise<boolean> {
  const right = await page.evaluate(() => (window as unknown as { rangers: { call: { right: number } | null } }).rangers.call?.right ?? null);
  if (right === null) return false;
  await page.waitForTimeout(420);
  await press(`#call-${right}`);
  await expect(page.locator('.calls')).toHaveCount(0);
  return true;
}

/** What a scripted player does next. `done` is only for stages with a Check button. */
export interface Next { dir: number; jumpPressed: boolean; done?: boolean }

/**
 * Plays an open stage to its results. A right build moves on by itself, so this
 * only presses Check where there is one, and answers a question when one comes.
 */
export async function playStage(page: Page, hands: Hands, press: (sel: string) => Promise<void>, look: () => Promise<Next | null>, question = '', answer: () => Promise<string> = async () => ''): Promise<void> {
  const end = Date.now() + STAGE_SECONDS * 1000;
  const ready = (): Promise<void> => page.waitForTimeout(420); // a new card ignores presses for a moment
  const breathe = breather(hands);
  while (Date.now() < end) {
    await breathe();
    const see = await look();
    if (see?.done) {
      await hands.move(0, false);
      if ((await look())?.done) await hands.check();
    } else if (see) await hands.move(see.dir, see.jumpPressed);
    else {
      await hands.move(0, false);
      if (await callIt(page, press)) continue;
      const now = await page.evaluate((q) => ({ title: document.querySelector('#card-title')?.textContent ?? '', card: !(document.querySelector('#overlay') as HTMLElement).hidden, ended: !!document.querySelector('#card #again'), fix: !!document.querySelector('#card #fix'), ask: !!q && !!document.querySelector(q), next: !!document.querySelector('#card #next'), scene: !!document.querySelector('#card .talk') }), question);
      if (/^(Stage clear|Etapa completada)/.test(now.title)) return;
      if (now.scene) { // the world's scene, after the first target
        await ready();
        await press('#go');
        continue;
      }
      if (now.card && now.ended) throw new Error(`The stage ended early: ${now.title}`);
      if (now.card && (now.fix || now.ask)) {
        await ready();
        await press(now.fix ? '#fix' : await answer()); // a late press can slip, and only then is there something to fix
        if (now.ask && !now.fix) await expect(page.locator(question)).toHaveCount(0);
      } else if (now.card && now.next) await expect(page.locator('#next')).toHaveCount(0, { timeout: 12_000 }); // it leaves by itself
    }
    await page.waitForTimeout(8);
  }
  throw new Error('The stage was not cleared in time.');
}
