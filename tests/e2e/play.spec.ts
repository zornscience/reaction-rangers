// Plays the built game from a nested path with real key presses and emulated
// touches. The arena's state is read through the check build's hook; every
// move goes through the browser's own input.

import { expect, test, type CDPSession, type Page } from '@playwright/test';

const STAGE_SECONDS = 260;

interface Hook { sim: never; run: { target: unknown; index: number } | null; mode: string; botInput(sim: never, target: unknown): { dir: number; jumpHeld: boolean } }
declare const rangers: Hook;

const look = (page: Page) => page.evaluate(() => {
  const { sim, run, mode } = rangers;
  if (!sim || !run || mode !== 'play') return null;
  // The bot puts extras back by itself; here it plays on a copy so that only real input counts.
  const s = sim as { counts: Record<string, number>; locked: boolean };
  const t = run.target as { z: number; a: number; charge: number };
  const goal: Record<string, number> = { p: t.z, n: t.a - t.z, e: t.z - t.charge };
  const extra = ['p', 'n', 'e'].find((k) => s.counts[k]! > goal[k]! && !(s.locked && k === 'e'));
  const done = ['p', 'n', 'e'].every((k) => s.counts[k] === goal[k]);
  return { extra, done, ...(extra || done ? { dir: 0, jumpHeld: false } : rangers.botInput(sim, t)) };
});

interface Hands { move(dir: number, jump: boolean): Promise<void>; toss(k: string): Promise<void>; check(): Promise<void>; next(): Promise<void> }

async function clearStage(page: Page, hands: Hands): Promise<void> {
  const end = Date.now() + STAGE_SECONDS * 1000;
  while (Date.now() < end) {
    const see = await look(page);
    if (see?.done) {
      await hands.move(0, false);
      if (!(await look(page))?.done) continue;
      await hands.check();
      await page.waitForTimeout(420);
      const last = await page.evaluate(() => rangers.run!.index === 4);
      await hands.next();
      if (last) return;
    } else if (see?.extra) await hands.toss(see.extra);
    else if (see) await hands.move(see.dir, see.jumpHeld);
    await page.waitForTimeout(12);
  }
  throw new Error('The stage was not cleared in time.');
}

function keys(page: Page): Hands {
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

async function thumbs(page: Page): Promise<Hands> {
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

test.describe('laptop, keyboard, English', () => {
  test.use({ viewport: { width: 1366, height: 650 } });
  for (const [i, name] of [[0, 'Neutral atoms'], [2, 'Ions'], [3, 'Nuclide symbols']] as const) {
    test(`clears stage ${i + 1} and keeps the result`, async ({ page }) => {
      test.setTimeout((STAGE_SECONDS + 40) * 1000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('?lang=en');
      await page.locator(`#stage-${i}`).focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(420);
      await page.keyboard.press('Enter');
      await clearStage(page, keys(page));
      await expect(page.locator('#card')).toContainText('Stage clear');
      await expect(page.locator('#card')).toContainText('5 of 5 right on the first check');
      await expect(page.locator('#card')).toContainText('New personal best');
      await page.reload();
      await expect(page.locator(`#stage-${i}`)).toContainText('Best: ');
      await expect(page.locator(`#stage-${i}`)).toContainText(name);
      await expect(page.locator('.xp')).toContainText('Level 2');
      expect(errors).toEqual([]);
    });
  }

  test('a wrong check explains itself, costs a heart, and three end the stage', async ({ page }) => {
    await page.goto('?lang=en');
    await page.click('#stage-2');
    await page.waitForTimeout(420);
    await page.click('#go');
    for (const left of [2, 1]) {
      await page.keyboard.press('Enter');
      await expect(page.locator('.why')).toContainText('this atom is neutral');
      const hintDog = page.getByAltText('Louie brought a hint');
      await expect(hintDog).toBeVisible();
      // The feedback card uses the same native pixel sprite at exactly 2x.
      const pixels = await hintDog.evaluate(async (node: HTMLImageElement) => {
        await node.decode();
        const canvas = document.createElement('canvas');
        canvas.width = node.naturalWidth;
        canvas.height = node.naturalHeight;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(node, 0, 0);
        const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        return {
          width: node.naturalWidth, height: node.naturalHeight,
          displayWidth: node.width, displayHeight: node.height,
          cornerAlpha: rgba[3],
          hasSemiTransparentPixels: rgba.some((value, i) => i % 4 === 3 && value !== 0 && value !== 255),
        };
      });
      expect(pixels).toEqual({ width: 48, height: 30, displayWidth: 96, displayHeight: 60, cornerAlpha: 0, hasSemiTransparentPixels: false });
      await expect(page.locator('#card')).toContainText(`You have ${left} left`);
      await page.waitForTimeout(420);
      await page.keyboard.press('Enter');
    }
    await page.keyboard.press('Enter');
    await expect(page.locator('#card-title')).toHaveText('Out of hearts');
  });

  test('pauses, and Escape resumes', async ({ page }) => {
    await page.goto('?lang=en');
    await page.click('#stage-0');
    await page.waitForTimeout(420);
    await page.click('#go');
    await page.keyboard.press('KeyP');
    await expect(page.locator('#card-title')).toHaveText('Paused');
    await page.keyboard.press('Escape');
    await expect(page.locator('#overlay')).toBeHidden();
  });
});

test.describe('phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test('clears stage 2', async ({ page }) => {
    test.setTimeout((STAGE_SECONDS + 40) * 1000);
    await page.goto('?lang=es');
    await page.tap('#stage-1');
    await page.waitForTimeout(420);
    await page.tap('#go');
    await clearStage(page, await thumbs(page));
    await expect(page.locator('#card')).toContainText('Etapa completada');
    await page.waitForTimeout(420);
    await page.tap('#quit');
    await expect(page.locator('.table')).toContainText('5 de 36 tarjetas');
  });
});

for (const [w, h] of [[320, 568], [360, 740], [740, 360], [1366, 650]] as const) {
  test(`fits ${w} x ${h} in both languages`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const lang of ['en', 'es']) {
      await page.goto(`?lang=${lang}`);
      await expect(page.locator('#stage-3')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => [...document.querySelectorAll('.bar *')].filter((n) => n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0).length)).toBe(0);
      for (const i of [0, 1, 2, 3]) {
        await page.click(`#stage-${i}`);
        await page.waitForTimeout(400);
        await page.click('#go');
        // Every control is on screen, big enough to tap, with nothing cut off.
        const bad = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#hud button, #target, #target *, #status')]
          .filter((n) => {
            const r = n.getBoundingClientRect();
            const small = n.tagName === 'BUTTON' && (r.width < 44 || r.height < 44);
            return !n.closest('.sr') && r.width > 0 && (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || small || n.scrollWidth > n.clientWidth + 2 && n.clientWidth > 0 && n.matches('button'));
          }).map((n) => n.id || n.className || n.tagName));
        expect(bad, `${lang} stage ${i + 1}`).toEqual([]);
        await page.click('#pause');
        await page.waitForTimeout(400);
        await page.click('#quit');
      }
    }
  });
}

test('installs as an app and opens with no connection', async ({ page, context }) => {
  await page.goto('?lang=es');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const manifest = await page.evaluate(async () => (await fetch(document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href)).json());
  expect(manifest).toMatchObject({ display: 'standalone', start_url: './' });
  await context.setOffline(true);
  await page.reload();
  await page.click('#stage-0');
  await expect(page.locator('#card-title')).toHaveText('Átomos neutros');
  // The pixel font and Mr. Zorn's sprites came from the device too.
  expect(await page.evaluate(() => document.fonts.check('20px "Jersey 15"'))).toBe(true);
  expect(await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => (r as PerformanceResourceTiming).responseStatus >= 400).length)).toBe(0);
});
