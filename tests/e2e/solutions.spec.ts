// Plays Solution Bay in the built game with real key presses and emulated
// touches: two stages in Mole Miner, two in Reaction Sorter, and the step from
// one to the other. The state is read through the check build's hook; every move
// goes through the browser's own input.

import { expect, test, type Page } from '@playwright/test';
import { BAY_SOLUTES, CURVES, MINE_BAY_STAGES, SORT_BAY_STAGES, type BayTray } from '../../src/solutions.ts';
import { STAGE_SECONDS, keys, playStage, thumbs, type Hands } from './hands.ts';

interface Move { dir: number; jumpPressed: boolean }
interface Hook {
  solutions: {
    miner: { sim: { picks: number[] } | null; run: { index: number } | null; job: { goal: number[]; choices: { ok: boolean }[] } | null };
    sorter: { sim: { placed: (number | null)[]; sending: unknown } | null; run: { target: BayTray; index: number } | null };
  };
  mode: string;
  minerInput(sim: unknown, goal: unknown): Move;
  sorterInput(sim: unknown, tray: unknown): Move;
}
declare const rangers: Hook;

/** What to do next, in whichever mode is up. */
const look = (page: Page) => page.evaluate(() => {
  const { solutions: { miner, sorter }, mode } = rangers;
  if (mode !== 'play') return null;
  if (miner.sim && miner.run && miner.job) {
    return { index: miner.run.index, ...rangers.minerInput(miner.sim, miner.job.goal) };
  }
  if (!sorter.sim || !sorter.run) return null;
  return { index: sorter.run.index, ...rangers.sorterInput(sorter.sim, sorter.run.target) };
});
const ready = (page: Page) => page.waitForTimeout(420); // a new card ignores presses for a moment
type Press = (sel: string) => Promise<void>;

async function openStage(page: Page, i: number, press: Press): Promise<void> {
  await press(`#stage-${i}`);
  await ready(page);
  await press('#go'); // the opening scene
  await ready(page);
  await press('#go');
}

const clearStage = (page: Page, hands: Hands, press: Press): Promise<void> =>
  playStage(page, hands, press, () => look(page), '.values', async () => `#value-${await page.evaluate(() => rangers.solutions.miner.job!.choices.findIndex((o) => o.ok))}`);

test.describe('Solution Bay on a laptop, keyboard, English', () => {
  test.use({ viewport: { width: 1366, height: 650 } });
  const press = (page: Page): Press => (sel) => page.locator(sel).press('Enter');

  test('clears stage 1 and keeps the result', async ({ page }) => {
    test.setTimeout((STAGE_SECONDS + 40) * 1000);
    await page.goto('?lang=en');
    await page.click('#world-solutions');
    await openStage(page, 0, press(page));
    await clearStage(page, keys(page), press(page));
    await expect(page.locator('#card')).toContainText(/[345] of 5 with no mistakes/);
    await page.reload();
    await expect(page.locator('h1')).toHaveText('Miner and Sorter');
    await expect(page.locator('#stage-0')).toContainText('Best: ');
    await expect(page.locator('.table')).toContainText(`of ${BAY_SOLUTES.length} solutes`);
    await expect(page.locator('.lessons a').last()).toHaveAttribute('href', /ph-calculations\/$/);
    expect(await page.locator('.lessons a').last().evaluate((a) => (a as HTMLAnchorElement).href)).toBe('https://zornscience.org/science/chemistry/unit-8-kinetics/ph-calculations/');
  });

  test('goes from stage 2 in Mole Miner straight to stage 3 in Reaction Sorter', async ({ page }) => {
    test.setTimeout((STAGE_SECONDS * 2 + 40) * 1000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('?lang=en&world=solutions');
    await openStage(page, 1, press(page));
    await clearStage(page, keys(page), press(page));
    await expect(page.locator('#card')).toContainText('Stage clear');
    await ready(page);
    await page.locator('#card .btn.main').press('Enter');
    await expect(page.locator('#card-title')).toHaveText('Solubility curves');
    await ready(page);
    await press(page)('#go');
    await expect(page.locator('#hud')).toHaveClass(/sorter/);
    expect(await page.evaluate(() => rangers.solutions.miner.sim)).toBeNull();
    await clearStage(page, keys(page), press(page));
    await expect(page.locator('#card')).toContainText(/[345] of 5 with no mistakes/);
    await page.reload();
    for (const i of [1, 2]) await expect(page.locator(`#stage-${i}`)).toContainText('Best: ');
    expect(errors).toEqual([]);
  });

  test('the graph stops the clock, and a second miss puts the card on it', async ({ page }) => {
    await page.goto('?lang=en&world=solutions');
    await openStage(page, 2, (sel) => page.click(sel));
    await page.keyboard.press('KeyC');
    await expect(page.locator('#card .curve polyline')).toHaveCount(1);
    await expect(page.locator('#card .curve circle')).toHaveCount(0);
    await ready(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('#overlay')).toBeHidden();
    await page.click('#curve');
    await ready(page);
    await page.click('#back');
    const wrong = async (): Promise<void> => {
      await page.evaluate(() => {
        const { sim, run } = rangers.solutions.sorter;
        const s = sim as unknown as { x: number; gates: { x: number }[]; current: number };
        const { cards, gates } = run!.target;
        s.x = s.gates[gates.findIndex((g) => g !== cards[s.current]!.gate)]!.x - 10;
      });
      await page.keyboard.press('Space');
    };
    await wrong();
    await expect(page.locator('#plan.hint')).toContainText('Below the curve is unsaturated');
    for (let i = 0; i < 2; i++) {
      await page.waitForTimeout(500);
      await wrong();
      await expect(page.locator('.why .curve circle')).toHaveCount(1);
      await ready(page);
      await page.keyboard.press('Enter');
      await expect(page.locator('#overlay')).toBeHidden();
    }
    await page.waitForTimeout(500);
    await wrong();
    await expect(page.locator('#card-title')).toHaveText('Out of hearts');
  });

  test('a wrong factor explains itself, and pause works', async ({ page }) => {
    await page.goto('?lang=en&world=solutions');
    await openStage(page, 1, (sel) => page.click(sel));
    await page.evaluate(() => {
      const { sim, job } = rangers.solutions.miner;
      const s = sim as unknown as { x: number; tunnels: { x: number }[] };
      s.x = s.tunnels[[0, 1, 2, 3].find((i) => i !== job!.goal[0])!]!.x - 10;
    });
    await page.keyboard.press('Space');
    await expect(page.locator('#plan.hint')).toContainText(/That factor|is already the total/);
    await page.keyboard.press('KeyP');
    await expect(page.locator('#card-title')).toHaveText('Paused');
  });
});

test.describe('Solution Bay on a phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test('clears stage 4', async ({ page }) => {
    test.setTimeout((STAGE_SECONDS + 40) * 1000);
    await page.goto('?lang=es&world=solutions');
    const tap: Press = (sel) => page.tap(sel);
    await openStage(page, 3, tap);
    await clearStage(page, await thumbs(page), tap);
    await expect(page.locator('#card')).toContainText('Etapa completada');
  });
});

for (const [w, h] of [[320, 568], [360, 740], [740, 360], [1366, 650]] as const) {
  test(`Solution Bay fits ${w} x ${h} in both languages`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: w, height: h });
    for (const lang of ['en', 'es']) for (const [i, stage] of [...MINE_BAY_STAGES, ...SORT_BAY_STAGES].entries()) {
      await page.goto(`?lang=${lang}&world=solutions`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.click(`#stage-${i}`);
      await ready(page);
      if (i === 0 && lang === 'en') { // the opening scene, once
        await page.click('#go');
        await ready(page);
      }
      await page.click('#go');
      await page.evaluate(() => document.fonts.ready);
      // Every cart, and enough trays to see every kind, put straight into play.
      const bad = await page.evaluate(async (tasks) => {
        interface Half { run: object; beginTarget(): void; updateHud(): void }
        interface Miner extends Half { job: { goal: number[] }; sim: { w: number; picks: number[]; tunnels: { x: number; w: number }[] } }
        interface Sorter extends Half { run: { stage: unknown }; pick(stage: unknown): BayTray[]; sim: { w: number; pick(i: number): void; placed: (number | null)[]; gates: { x: number; w: number }[] } }
        const { miner, sorter } = rangers.solutions as unknown as { miner: Miner; sorter: Sorter };
        const out = new Set<string>();
        const box = (n: Element) => n.getBoundingClientRect();
        const shown = async (at: string, width: number, signs: string, spots: { x: number; w: number }[], margin: number): Promise<void> => {
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          const canvas = box(document.querySelector('#game')!);
          const arena = box(document.querySelector('#arena')!);
          const k = canvas.width / width;
          if (canvas.bottom > arena.bottom + 1 || canvas.top < arena.top - 1) out.add(`${at}: arena cut off`);
          const buttons = [...document.querySelectorAll('#hud button')].map(box);
          buttons.forEach((a, x) => buttons.forEach((b, y) => { if (x < y && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.add(`${at}: buttons overlap`); }));
          for (const n of document.querySelectorAll<HTMLElement>('#hud button, #hud button *:not(.sr), #target, #target *:not(.sr), #status')) {
            const r = box(n);
            const home = n.closest('button') ? box(n.closest('button')!) : { left: 0, right: innerWidth };
            if (r.width > 1 && (r.left < home.left - 1 || r.right > home.right + 1 || r.top < 0 || (n.tagName === 'BUTTON' && (r.width < 44 || r.height < 44)))) out.add(`${at}: ${n.className || n.id || n.tagName} "${n.textContent}" ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
          document.querySelectorAll(signs).forEach((n, i) => {
            const r = box(n);
            const spot = spots[i]!;
            if (r.left < canvas.left + (spot.x - spot.w / 2 + margin) * k - 1 || r.right > canvas.left + (spot.x + spot.w / 2 - margin) * k + 1) out.add(`sign ${n.textContent}: ${(r.width / k).toFixed(1)} on ${spot.w}`);
          });
          const board = document.querySelector<HTMLElement>('.sort-board');
          if (board) {
            const r = box(board);
            if (r.left < canvas.left || r.right > canvas.right || r.width > 330 * k) out.add(`${at}: board`);
            if (parseFloat(getComputedStyle(board).fontSize) < 11) out.add(`${at}: board text`);
          }
        };
        for (const task of tasks) {
          Object.defineProperty(miner.run, 'target', { value: task, configurable: true });
          miner.beginTarget();
          miner.sim.picks = [...miner.job.goal];
          miner.updateHud();
          await shown(task.id, miner.sim.w, '.tunnel-sign', miner.sim.tunnels, 3);
        }
        if (!tasks.length) for (let run = 0; run < 6; run++) for (const tray of sorter.pick(sorter.run.stage)) {
          Object.defineProperty(sorter.run, 'target', { value: tray, configurable: true });
          sorter.beginTarget();
          for (let c = 0; c < tray.cards.length; c++) {
            sorter.sim.pick(c);
            sorter.sim.placed = tray.cards.map((x, k) => (k === c ? null : tray.gates.indexOf(x.gate)));
            sorter.updateHud();
            await shown(tray.cards[c]!.id, sorter.sim.w, '.gate-sign', sorter.sim.gates, 4);
          }
        }
        return [...out];
      }, 'guided' in stage ? stage.pools.flat() : []);
      expect(bad, `${lang} ${stage.id}`).toEqual([]);
      if (stage.id === 'solubility') {
        await page.evaluate(() => {
          const { sorter } = rangers.solutions as unknown as { sorter: { run: { target: BayTray }; beginTarget(): void } };
          Object.defineProperty(sorter.run, 'target', { value: { ...sorter.run.target, all: true, solute: 'KNO3' }, configurable: true });
          sorter.beginTarget();
        });
        await page.click('#curve');
        await expect(page.locator('.curve polyline')).toHaveCount(Object.keys(CURVES).length);
        // The whole graph shows without scrolling.
        const [graph, row] = [(await page.locator('.curve').boundingBox())!, (await page.locator('#card .row').boundingBox())!];
        expect(graph.y + graph.height, `${lang} graph`).toBeLessThanOrEqual(row.y + 1);
      }
    }
  });
}
