import { expect, test } from '@playwright/test';

const worlds = ['atom', 'heights', 'harbor', 'ridge', 'forest', 'spark', 'mines', 'solutions', 'volcano'] as const;

test('the nine illustrated worlds load and enter their first stage', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript((ids) => localStorage.setItem('reaction-rangers.save.v1', JSON.stringify({scenes: ['opening'], seen: ids})), worlds);
  await page.goto('?lang=en');
  for (const world of worlds) {
    await page.locator('#world-' + world).click();
    await expect(page.locator('#world-' + world)).toHaveAttribute('aria-pressed', 'true');
    const art = await page.locator('#world-' + world).evaluate(async (node) => {
      const url = getComputedStyle(node).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
      if (!url) return false;
      const image = new Image();
      image.src = url;
      await image.decode();
      return image.naturalWidth === 400 && image.naturalHeight === 260;
    });
    expect(art, world).toBe(true);
    await page.locator('#stage-0').click();
    await page.waitForTimeout(420);
    await page.locator('#go').click();
    await expect(page.locator('#game')).toBeVisible();
    await page.locator('#pause').click();
    await page.waitForTimeout(420);
    await page.locator('#quit').click();
  }
  expect(errors).toEqual([]);
});

test('legacy eyewear selections cannot change the new portrait', async ({ page }) => {
  await page.goto('?lang=en');
  await page.evaluate(() => localStorage.setItem('reaction-rangers.save.v1', JSON.stringify({ xp: 5000, coat: 'white', goggles: 'red' })));
  await page.reload();
  await page.click('#open-locker');
  await expect(page.locator('#coat-white')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[id^="goggles-"]')).toHaveCount(0);
  const portrait = () => page.locator('#portrait').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const before = await portrait();
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('reaction-rangers.save.v1')!);
    localStorage.setItem('reaction-rangers.save.v1', JSON.stringify({ ...data, goggles: 'cyan' }));
  });
  await page.reload();
  await page.click('#open-locker');
  await expect(page.locator('#coat-white')).toHaveAttribute('aria-pressed', 'true');
  expect(await portrait()).toBe(before);
  await page.locator('#coat-gold').click();
  expect(await portrait()).not.toBe(before);
});
