// Plays the built game from a nested path with real key presses and emulated
// touches. The arena's state is read through the check build's hook; every
// move goes through the browser's own input.

import { expect, test, type Page } from '@playwright/test';
import { STAGE_SECONDS, breather, callIt, keys, thumbs, type Hands } from './hands.ts';

interface Hook { sfx: { play(name: string): void }; sim: never; run: { target: unknown; index: number } | null; mode: string; botInput(sim: never, target: unknown): { dir: number; jumpHeld: boolean } }
declare const rangers: Hook;

const look = (page: Page) => page.evaluate(() => {
  const { sim, run, mode } = rangers;
  return !sim || !run || mode !== 'play' ? null : rangers.botInput(sim, run.target);
});

/** Plays a stage with movement alone: every built atom has to move on by itself. */
async function clearStage(page: Page, hands: Hands): Promise<void> {
  const end = Date.now() + STAGE_SECONDS * 1000;
  const breathe = breather(hands);
  while (Date.now() < end) {
    await breathe();
    const see = await look(page);
    if (see) await hands.move(see.dir, see.jumpHeld);
    else {
      await hands.move(0, false);
      if (await callIt(page, (sel) => page.locator(sel).click())) continue;
      // Read in one go: a built atom's card may close at any moment.
      const now = await page.evaluate(() => ({ title: document.querySelector('#card-title')?.textContent ?? '', ended: !!document.querySelector('#card #again') }));
      if (/^(Stage clear|Etapa completada)/.test(now.title)) return;
      if (now.ended) throw new Error(`The stage ended early: ${now.title}`);
      // Real presses arrive late, so the scripted player may slip. Only then is a press needed.
      if (await page.locator('#fix').count()) await page.locator('#fix').click();
    }
    await page.waitForTimeout(12);
  }
  throw new Error('The stage was not cleared in time.');
}

test.describe('laptop, keyboard, English', () => {
  test.use({ viewport: { width: 1366, height: 650 } });
  for (const [i, name] of [[0, 'Neutral atoms'], [2, 'Ions'], [3, 'Nuclide symbols']] as const) {
    test(`clears stage ${i + 1} and keeps the result`, async ({ page }) => {
      test.setTimeout((STAGE_SECONDS + 40) * 1000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('?lang=en');
      await page.evaluate(() => {
        const heard: string[] = [];
        Object.assign(window, { heard });
        rangers.sfx.play = (name) => void heard.push(name);
      });
      await page.locator(`#stage-${i}`).focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(420);
      await page.keyboard.press('Enter');
      await clearStage(page, keys(page));
      await expect(page.locator('#card')).toContainText('Stage clear');
      const heard = await page.evaluate(() => (window as unknown as { heard: string[] }).heard);
      expect(heard.filter((n) => n === 'clear')).toHaveLength(1);
      expect(heard.filter((n) => n === 'card')).toHaveLength(5); // five atoms, all new
      await expect(page.locator('#card')).toContainText(/[345] of 5 with no mistakes/);
      await expect(page.locator('#card')).toContainText('New personal best');
      await page.reload();
      await expect(page.locator(`#stage-${i}`)).toContainText('Best: ');
      await expect(page.locator(`#stage-${i}`)).toContainText(name);
      await page.click('#open-locker');
      await expect(page.locator('.xp')).toContainText('Level 2');
      expect(errors).toEqual([]);
    });
  }

  test('an overload clears at the pad, costs a heart when time runs out, and three end the stage', async ({ page }) => {
    await page.goto('?lang=en');
    await page.click('#stage-0');
    await page.waitForTimeout(420);
    await page.click('#go');
    await expect(page.locator('#check')).toHaveCount(0);
    // The first atom has at most 2 protons. A bundle of five lands on Mr. Zorn after a real key press.
    const tooMany = async (): Promise<void> => {
      await page.keyboard.press('ArrowRight', { delay: 60 });
      await page.evaluate(() => {
        const sim = rangers.sim as { x: number; y: number; drops: unknown[] };
        sim.drops = [{ id: 900, type: 'p', n: 5, x: sim.x + 8, y: sim.y, vy: 0 }];
      });
      await expect(page.locator('#plan')).toContainText('Too many protons! Reach the glowing pad or lose a heart.');
      await expect(page.locator('#fuse')).toHaveText(/^[2-5]$/);
    };
    // In time: the counters go back to zero and play goes on, with no card, no message and no heart lost.
    await tooMany();
    const key = await page.evaluate(() => { const sim = rangers.sim as { x: number; overload: { x: number } }; return sim.overload.x > sim.x ? 'ArrowRight' : 'ArrowLeft'; });
    await page.keyboard.down(key);
    await expect(page.locator('#count-p')).toHaveText('0');
    await expect(page.locator('#plan')).toBeHidden();
    await expect(page.locator('#overlay')).toBeHidden();
    expect(await page.evaluate(() => (rangers.sim as { started: boolean }).started)).toBe(true);
    await page.keyboard.up(key);
    await expect(page.locator('#hearts')).toHaveAttribute('aria-label', /^3 /);
    for (const left of [2, 1]) {
      await tooMany();
      await expect(page.locator('#card-title')).toHaveText('Time ran out', { timeout: 9000 });
      await expect(page.locator('.why')).toContainText('Protons decide the element');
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
      await expect(page.locator('#overlay')).toBeHidden();
      await expect(page.locator('#count-p')).toHaveText('0');
    }
    await tooMany();
    await expect(page.locator('#card-title')).toHaveText('Out of hearts', { timeout: 9000 });
  });

  test('a press as the card comes up does not hold it, and a later one does', async ({ page }) => {
    await page.goto('?lang=en');
    await page.click('#stage-0');
    await page.waitForTimeout(420);
    await page.click('#go');
    // Build the first atom at once, and press the card's title after `wait` ms.
    const build = (wait: number) => page.evaluate(async (ms) => {
      const { sim, run, solve } = rangers as unknown as { sim: { counts: unknown; halt: unknown; started: boolean; events: unknown[] }; run: { target: unknown }; solve(t: unknown): unknown };
      sim.counts = solve(run.target);
      sim.started = true;
      sim.halt = 'built';
      sim.events.push({ kind: 'built' });
      while (!document.querySelector('#card #next')) await new Promise(requestAnimationFrame);
      await new Promise((done) => setTimeout(done, ms));
      document.querySelector('#card-title')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    }, wait);
    await build(100);
    await expect(page.locator('#next')).toHaveClass(/filling/);
    await expect(page.locator('.calls')).toBeVisible({ timeout: 12000 }); // on to the second atom by itself
    await callIt(page, (sel) => page.locator(sel).click());
    await expect(page.locator('#overlay')).toBeHidden();
    await build(900);
    await expect(page.locator('#next')).not.toHaveClass(/filling/);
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
    await page.tap('#open-cards');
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
