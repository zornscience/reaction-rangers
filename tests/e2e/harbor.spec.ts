// Plays Ion Harbor in the built game with real key presses and emulated touches.
// The dock's state is read through the check build's hook; every move goes
// through the browser's own input.

import { expect, test, type Page } from '@playwright/test';
import { ALL_COMPOUNDS, HARBOR_STAGES, formulaOf, type Cargo, type Compound } from '../../src/ionic.ts';
import { STAGE_SECONDS, keys, playStage, thumbs, type Hands } from './hands.ts';

interface Hook { harbor: { sim: { cargo: Cargo; x: number; judge: { overload: { x: number } | null } } | null; run: { target: Compound; index: number } | null }; mode: string; harborInput(sim: unknown, target: unknown): { dir: number; jumpPressed: boolean } }
declare const rangers: Hook;

const look = (page: Page) => page.evaluate(() => {
  const { harbor: { sim, run }, mode } = rangers;
  return sim && run && mode === 'play' ? { cargo: sim.cargo, target: run.target, index: run.index, ...rangers.harborInput(sim, run.target) } : null;
});
const ready = (page: Page) => page.waitForTimeout(420); // a new card ignores presses for a moment

async function openStage(page: Page, i: number, tap: (sel: string) => Promise<void>): Promise<void> {
  await tap(`#stage-${i}`);
  await ready(page);
  await tap('#go'); // the opening scene
  await ready(page);
  await tap('#go');
}

const clearStage = (page: Page, i: number, hands: Hands, pick: (sel: string) => Promise<void>): Promise<void> =>
  playStage(page, hands, pick, () => look(page), HARBOR_STAGES[i]!.label ? '.labels' : '', async () => {
    const target = await page.evaluate(() => rangers.harbor.run!.target);
    const texts = await page.locator('.labels .btn').evaluateAll((all) => all.map((b) => b.innerHTML));
    return `#label-${texts.indexOf(formulaOf(target))}`;
  });

test.describe('Ion Harbor on a laptop, keyboard, English', () => {
  test.use({ viewport: { width: 1366, height: 650 } });
  for (const i of [0, 1, 3]) {
    test(`clears stage ${i + 1} and keeps the result`, async ({ page }) => {
      test.setTimeout((STAGE_SECONDS + 40) * 1000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('?lang=en');
      await page.click('#world-harbor');
      await openStage(page, i, (sel) => page.locator(sel).press('Enter'));
      await clearStage(page, i, keys(page), (sel) => page.locator(sel).press('Enter'));
      await expect(page.locator('#card')).toContainText('Stage clear');
      await expect(page.locator('#card')).toContainText(/[345] of 5 with no mistakes/);
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Formula Blaster');
      await expect(page.locator(`#stage-${i}`)).toContainText('Best: ');
      await expect(page.locator('.table')).toContainText(`5 of ${ALL_COMPOUNDS.length} compounds`);
      expect(errors).toEqual([]);
    });
  }

  test('a wrong ion clears at the pad, costs a heart when time runs out, and three end the stage', async ({ page }) => {
    await page.goto('?lang=en&world=harbor');
    await openStage(page, 0, (sel) => page.click(sel));
    await expect(page.locator('#check')).toHaveCount(0);
    const wrong = async (): Promise<void> => {
      await page.keyboard.press('ArrowRight', { delay: 60 });
      // Every ion on the lines turns into one that no crate of this stage takes, and one is hooked by hand.
      await expect.poll(async () => {
        await page.evaluate((ion) => { for (const t of (rangers.harbor.sim as unknown as { tokens: { ion: unknown }[] }).tokens) t.ion = ion; }, ALL_COMPOUNDS.find((c) => c.id === 'NH4:PO4')!.cation);
        await page.keyboard.press('Space');
        return page.evaluate(() => rangers.harbor.sim?.judge.overload !== null);
      }).toBe(true);
      await expect(page.locator('#plan')).toContainText('does not belong in this crate! Reach the glowing pad or lose a heart.');
    };
    await wrong();
    const key = await page.evaluate(() => { const sim = rangers.harbor.sim!; return sim.judge.overload!.x > sim.x ? 'ArrowRight' : 'ArrowLeft'; });
    await page.keyboard.down(key);
    // The slot is empty again and play goes on. The strip is back to the controls, with no message about the ion.
    await expect.poll(() => page.evaluate(() => rangers.harbor.sim!.judge.overload)).toBeNull();
    await expect(page.locator('#plan')).not.toHaveClass(/alarm|hint/);
    await expect(page.locator('#overlay')).toBeHidden();
    await page.keyboard.up(key);
    await expect(page.locator('#hearts')).toHaveAttribute('aria-label', /^3 /);
    for (const left of [2, 1]) {
      await wrong();
      await expect(page.locator('#card-title')).toHaveText('Time ran out', { timeout: 9000 });
      await expect(page.locator('#card')).toContainText(`You have ${left} left`);
      await ready(page);
      await page.keyboard.press('Enter');
      await expect(page.locator('#overlay')).toBeHidden();
    }
    await wrong();
    await expect(page.locator('#card-title')).toHaveText('Out of hearts', { timeout: 9000 });
  });

  test('the help and pause stop play, and Escape returns to it', async ({ page }) => {
    await page.goto('?lang=en&world=harbor');
    await openStage(page, 3, (sel) => page.click(sel));
    await page.keyboard.press('KeyC');
    await expect(page.locator('#guide')).toContainText('nitrite');
    await page.keyboard.press('Escape');
    await expect(page.locator('#help')).toBeHidden();
    await page.keyboard.press('KeyP');
    await expect(page.locator('#card-title')).toHaveText('Paused');
    await page.keyboard.press('Escape');
    await expect(page.locator('#overlay')).toBeHidden();
    // The opening is shown once, and again on request.
    await page.goto('?lang=en&world=harbor');
    await page.click('#stage-0');
    await expect(page.locator('#card-title')).toHaveText('Equal charges');
    await page.keyboard.press('Escape');
    await page.click('#story');
    await expect(page.locator('.talk')).toContainText('Zero!');
  });
});

test.describe('Ion Harbor on a phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test('clears stage 3', async ({ page }) => {
    test.setTimeout((STAGE_SECONDS + 40) * 1000);
    await page.goto('?lang=es&world=harbor');
    await openStage(page, 2, (sel) => page.tap(sel));
    await clearStage(page, 2, await thumbs(page), (sel) => page.tap(sel));
    await expect(page.locator('#card')).toContainText('Etapa completada');
  });
});

for (const [w, h] of [[320, 568], [360, 740], [740, 360], [1366, 650]] as const) {
  test(`Ion Harbor fits ${w} x ${h} in both languages`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    // The longest names and the widest ions, put straight into play.
    const wide = ['Mg:C2H3O2', 'NH4:PO4', 'Al:SO4', 'Fe3:NO3'].map((id) => ALL_COMPOUNDS.find((c) => c.id === id)!);
    for (const lang of ['en', 'es']) {
      await page.goto(`?lang=${lang}&world=harbor`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.click('#stage-2');
      await ready(page);
      await page.click('#go');
      if (lang === 'en') {
        await ready(page);
        await page.click('#go');
      }
      for (const c of wide) {
        const bad = await page.evaluate(async (c) => {
          const { harbor } = rangers as unknown as { harbor: { run: { target: Compound }; sim: { cargo: Cargo }; showTarget(): void; updateHud(): void } };
          Object.defineProperty(harbor.run, 'target', { value: c, configurable: true });
          harbor.sim.cargo = { cation: { ion: c.cation, n: 3 }, anion: { ion: c.anion, n: 3 } };
          harbor.showTarget();
          harbor.updateHud();
          await new Promise(requestAnimationFrame);
          const buttons = [...document.querySelectorAll('#counters > *')].map((n) => n.getBoundingClientRect());
          if (buttons.some((r, i) => i > 0 && r.left < buttons[i - 1]!.right)) return ['buttons overlap'];
          return [...document.querySelectorAll<HTMLElement>('#hud button, #hud button *, #target, #target *, #status')].filter((n) => {
            const r = n.getBoundingClientRect();
            const box = n.closest('button')?.getBoundingClientRect() ?? { left: 0, right: innerWidth };
            const small = n.tagName === 'BUTTON' && (r.width < 44 || r.height < 44);
            return r.width > 0 && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < 0 || small || (n.tagName === 'BUTTON' && n.scrollWidth > n.clientWidth + 2));
          }).map((n) => n.id || n.className || n.tagName);
        }, c);
        expect(bad, `${lang} ${c.id}`).toEqual([]);
      }
    }
  });
}
