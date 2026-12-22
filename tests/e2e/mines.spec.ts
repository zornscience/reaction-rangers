// Plays Mole Mines in the built game with real key presses and emulated
// touches. The mine's state is read through the check build's hook; every move
// goes through the browser's own input.

import { expect, test, type Page } from '@playwright/test';
import { MINE_STAGES, ORES, type MineTask } from '../../src/moles.ts';
import { STAGE_SECONDS, keys, thumbs, type Hands } from './hands.ts';

interface Hook {
  mines: { sim: { picks: number[]; started: boolean } | null; run: { index: number } | null; job: { goal: number[]; choices: { ok: boolean }[] } | null };
  mode: string;
  minerInput(sim: unknown, goal: unknown): { dir: number; jumpPressed: boolean };
  minerExtra(picks: number[], goal: number[]): number;
}
declare const rangers: Hook;

const look = (page: Page) => page.evaluate(() => {
  const { mines: { sim, run, job }, mode } = rangers;
  if (!sim || !run || !job || mode !== 'play') return null;
  const extra = rangers.minerExtra(sim.picks, job.goal);
  return { picks: sim.picks, extra: extra < 0 ? -1 : sim.picks[extra]!, at: extra, done: extra < 0 && sim.picks.length === job.goal.length, value: job.choices.findIndex((o) => o.ok), index: run.index, ...rangers.minerInput(sim, job.goal) };
});
const ready = (page: Page) => page.waitForTimeout(420); // a new card ignores presses for a moment
type Press = (sel: string) => Promise<void>;

async function openStage(page: Page, i: number, tap: Press): Promise<void> {
  await tap(`#stage-${i}`);
  await ready(page);
  await tap('#go'); // the opening scene
  await ready(page);
  await tap('#go');
}

async function clearStage(page: Page, hands: Hands, pick: Press, byElement: boolean): Promise<void> {
  const end = Date.now() + STAGE_SECONDS * 1000;
  while (Date.now() < end) {
    const see = await look(page);
    if (see?.done) {
      await hands.move(0, false);
      if (!(await look(page))?.done) continue;
      await hands.check();
      await expect(page.locator('.values')).toBeVisible();
      await ready(page);
      await pick(`#value-${see.value}`);
      await expect(page.locator('.ecard.ore')).toBeVisible();
      await ready(page);
      await hands.next();
      if (see.index === 4) return;
    } else if (see && see.at >= 0) {
      // A late press can dig once too often. Taking it out again is free.
      await hands.move(0, false);
      await pick(`#slot-${byElement ? see.extra : see.at}`);
    } else if (see) await hands.move(see.dir, see.jumpPressed);
    await page.waitForTimeout(8);
  }
  throw new Error('The stage was not cleared in time.');
}

test.describe('Mole Mines on a laptop, keyboard, English', () => {
  test.use({ viewport: { width: 1366, height: 650 } });
  for (const i of [0, 1, 2]) {
    test(`clears stage ${i + 1} and keeps the result`, async ({ page }) => {
      test.setTimeout((STAGE_SECONDS + 40) * 1000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('?lang=en');
      await page.click('#world-mines');
      const press: Press = (sel) => page.locator(sel).press('Enter');
      await openStage(page, i, press);
      await clearStage(page, keys(page), press, i === 0);
      await expect(page.locator('#card')).toContainText('Stage clear');
      await expect(page.locator('#card')).toContainText('5 of 5 right on the first check');
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Mole Miner');
      await expect(page.locator(`#stage-${i}`)).toContainText('Best: ');
      await expect(page.locator('.table')).toContainText(`of ${ORES.length} substances weighed`);
      expect(errors).toEqual([]);
    });
  }

  test('wrong setups explain themselves, and three end the stage', async ({ page }) => {
    await page.goto('?lang=en&world=mines');
    await openStage(page, 3, (sel) => page.click(sel));
    await expect(page.locator('#note')).not.toContainText('Units left');
    for (const left of [2, 1]) {
      await page.keyboard.press('Enter');
      await expect(page.locator('.why')).toContainText('The cart is empty');
      if (left === 1) await expect(page.locator('.why')).toContainText('Here it is');
      await expect(page.locator('#card')).toContainText(`You have ${left} left`);
      await ready(page);
      await page.keyboard.press('Enter');
      await expect(page.locator('#overlay')).toBeHidden();
      await expect(page.locator('#note')).toContainText('Units left');
    }
    await page.keyboard.press('Enter');
    await expect(page.locator('#card-title')).toHaveText('Out of hearts');
  });

  test('a wrong value costs a heart and is explained, number keys take factors out, and Escape returns from pause', async ({ page }) => {
    await page.goto('?lang=en&world=mines');
    await openStage(page, 1, (sel) => page.click(sel));
    await page.keyboard.press('Space');
    await expect.poll(async () => (await look(page))!.picks.length).toBe(1);
    await page.keyboard.press('1');
    expect((await look(page))!.picks).toEqual([]);
    await page.keyboard.press('KeyP');
    await expect(page.locator('#card-title')).toHaveText('Paused');
    await page.keyboard.press('Escape');
    const { wrong, right } = await page.evaluate(() => {
      const { mines } = rangers;
      mines.sim!.picks = [...mines.job!.goal];
      return { wrong: mines.job!.choices.findIndex((o) => !o.ok), right: mines.job!.choices.findIndex((o) => o.ok) };
    });
    await page.keyboard.press('Enter');
    await expect(page.locator('#card-title')).toHaveText('The setup is right');
    await ready(page);
    await page.click(`#value-${wrong}`);
    await expect(page.locator('#card-title')).toHaveText('Not that value');
    await expect(page.locator('#card')).toContainText('You have 2 left');
    await expect(page.locator(`#value-${wrong}`)).toBeDisabled();
    await ready(page);
    await page.click(`#value-${right}`);
    await expect(page.locator('.ecard.ore')).toBeVisible();
  });
});

test.describe('Mole Mines on a phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test('clears stage 4', async ({ page }) => {
    test.setTimeout((STAGE_SECONDS + 40) * 1000);
    await page.goto('?lang=es&world=mines');
    const tap: Press = (sel) => page.tap(sel);
    await openStage(page, 3, tap);
    await clearStage(page, await thumbs(page), tap, false);
    await expect(page.locator('#card')).toContainText('Etapa completada');
  });
});

for (const [w, h] of [[320, 568], [360, 740], [740, 360], [1366, 650]] as const) {
  test(`Mole Mines fits ${w} x ${h} in both languages`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: w, height: h });
    // Every task, with a right cart, put straight into play.
    for (const lang of ['en', 'es']) {
      await page.goto(`?lang=${lang}&world=mines`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.click('#stage-0');
      await ready(page);
      await page.click('#go');
      if (lang === 'en') {
        await ready(page);
        await page.click('#go');
      }
      const bad = await page.evaluate(async (all) => {
        interface Game { run: object; job: { goal: number[] }; sim: { picks: number[]; tunnels: { x: number; w: number }[]; w: number; floorY: number }; beginTarget(): void; updateHud(): void }
        const { mines } = rangers as unknown as { mines: Game };
        const out: string[] = [];
        for (const { task, stage } of all) {
          Object.defineProperty(mines.run, 'target', { value: task, configurable: true });
          Object.defineProperty(mines.run, 'stage', { value: { ...stage, guided: true }, configurable: true });
          mines.beginTarget();
          mines.sim.picks = [...mines.job.goal];
          mines.updateHud();
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          const box = (n: Element) => n.getBoundingClientRect();
          const buttons = [...document.querySelectorAll('#counters .slot')].map(box);
          if (buttons.some((r, i) => i > 0 && r.left < buttons[i - 1]!.right)) out.push(`${task.id}: buttons overlap`);
          for (const n of document.querySelectorAll<HTMLElement>('#hud button, #hud button *:not(.sr), #target, #target *:not(.sr), #status')) {
            const r = box(n);
            const home = n.closest('button') ? box(n.closest('button')!) : { left: 0, right: innerWidth, top: 0, bottom: innerHeight };
            const small = n.tagName === 'BUTTON' && (r.width < 44 || r.height < 44);
            if (r.width > 1 && (r.left < home.left - 1 || r.right > home.right + 1 || r.top < home.top - 1 || r.bottom > home.bottom + 1 || small)) out.push(`${task.id}: ${n.id || n.className || n.tagName}`);
          }
          // Every word stays on its own sign, and the arena is not cut off.
          const canvas = box(document.querySelector('#game')!);
          const arena = box(document.querySelector('#arena')!);
          if (canvas.bottom > arena.bottom + 1 || canvas.top < arena.top - 1) out.push(`arena cut off by ${(canvas.height - arena.height).toFixed(0)} with hud ${box(document.querySelector('#hud')!).height.toFixed(0)}`);
          const k = canvas.width / mines.sim.w;
          document.querySelectorAll('.tunnel-sign').forEach((n, i) => {
            const t = mines.sim.tunnels[i]!;
            const r = box(n);
            if (r.width > (t.w - 6) * k + 1 || r.height > 41 * k) out.push(`${task.id}: sign ${i} is ${(r.width / k).toFixed(1)} x ${(r.height / k).toFixed(1)} on ${t.w}`);
          });
        }
        return out;
      }, MINE_STAGES.flatMap((stage) => stage.pools.flat().map((task) => ({ task: task as MineTask, stage: { ...stage, pools: [] } }))));
      expect([...new Set(bad)], lang).toEqual([]);
    }
  });
}
