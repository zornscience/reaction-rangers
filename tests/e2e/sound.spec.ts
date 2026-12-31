// The recorded effects: they load with the switch, and play at their moments.

import { expect, test, type Page } from '@playwright/test';

interface Hook { sfx: { ready: number; play(name: string, wait?: number, pitch?: number): void }; sim: { x: number; y: number; drops: unknown[]; counts: Record<string, number> }; battle: { sim: { beam: unknown; rest: number } | null; quick: { id: string; right: number; options: string[] } | null }; mode: string }
declare const rangers: Hook;
declare const heard: string[];

/** Turn Effects on, and note every sound the game asks for from then on. */
async function listen(page: Page): Promise<void> {
  await page.click('#sound');
  await expect(page.locator('#sound')).toHaveText('Effects: on');
  await expect.poll(() => page.evaluate(() => rangers.sfx.ready)).toBe(6);
  await page.evaluate(() => {
    const list: string[] = [];
    Object.assign(window, { heard: list });
    const { sfx } = rangers;
    const play = sfx.play.bind(sfx);
    sfx.play = (name, wait, pitch) => {
      list.push(pitch && name === 'card' ? `${name} ${pitch > 1 ? 'gold' : 'plain'}` : name);
      play(name, wait, pitch);
    };
  });
}
const sounds = (page: Page) => page.evaluate(() => heard.splice(0));
async function press(page: Page, sel: string): Promise<void> {
  await expect(page.locator(sel)).toBeVisible();
  await page.waitForTimeout(420);
  await page.locator(sel).press('Enter');
}

test('the countdown ticks, a lost heart has its own sound, and a new card chimes', async ({ page }) => {
  const files: string[] = [];
  page.on('request', (r) => { if (/\.mp3/.test(r.url()) && !r.url().startsWith('data:')) files.push(r.url()); });
  await page.goto('?lang=en');
  await listen(page);
  await press(page, '#stage-0');
  await press(page, '#go');
  const drop = (type: string, n: number) => page.evaluate(([t, k]) => {
    const { sim } = rangers;
    sim.drops = [{ id: 900 + Math.random(), type: t, n: k, x: sim.x + 8, y: sim.y, vy: 0 }];
  }, [type, n] as const);
  await page.keyboard.press('ArrowRight', { delay: 60 });
  await drop('p', 5);
  await expect(page.locator('#card-title')).toHaveText('Time ran out', { timeout: 9000 });
  const late = await sounds(page);
  expect(late.filter((s) => s === 'tick').length).toBeGreaterThan(4);
  expect(late.filter((s) => s === 'wrong').length).toBe(1);
  expect(late.at(-1)).toBe('heart');
  await press(page, '#fix');
  // Build the atom from exact drops. It was not a clean build, so its card is plain.
  await page.keyboard.press('ArrowRight', { delay: 60 });
  await page.evaluate(() => { heard.length = 0; });
  const need = await page.evaluate(() => (rangers as unknown as { run: { target: { z: number; n: number; charge: number } } }).run.target);
  for (const [type, n] of [['p', need.z], ['n', need.n], ['e', need.z - need.charge]] as const) {
    if (!n) continue;
    await drop(type, n);
    await page.waitForFunction(([t, k]) => rangers.sim.counts[t] === k, [type, n] as const);
  }
  await expect(page.locator('#card .ecard')).toBeVisible();
  expect(await sounds(page)).toEqual(expect.arrayContaining(['right', 'card plain']));
  expect(files).toEqual([]);
});

for (const kind of ['right', 'wrong'] as const) test(`a machine battle ends with its own jingle: every answer ${kind}`, async ({ page }) => {
  await page.goto('?lang=en');
  await listen(page);
  await press(page, '#boss');
  await press(page, '#go');
  await press(page, '#go');
  const turns = kind === 'right' ? 10 : 3;
  for (let i = 0; i < turns; i++) {
    await page.waitForFunction(() => rangers.mode === 'play' && rangers.battle.sim && !rangers.battle.sim.beam && rangers.battle.sim.rest <= 0);
    const [at, id] = await page.evaluate((k) => { const q = rangers.battle.quick!; return [k === 'right' ? q.right : (q.right + 1) % q.options.length, q.id] as const; }, kind);
    await page.keyboard.press(String(at + 1));
    await page.waitForFunction((was) => rangers.mode === 'card' || rangers.battle.quick?.id !== was, id, { timeout: 15_000 });
    if (kind === 'wrong') await press(page, '#next');
  }
  await expect(page.locator('#card-title')).toHaveText(kind === 'right' ? 'Machine repaired' : 'Out of hearts');
  const all = await sounds(page);
  expect(all.filter((s) => s === 'won' || s === 'lost')).toEqual([kind === 'right' ? 'won' : 'lost']);
  expect(all.filter((s) => s === 'heart').length).toBe(kind === 'right' ? 0 : 3);
});
