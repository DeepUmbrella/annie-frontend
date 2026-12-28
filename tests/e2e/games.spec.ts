import { test, expect } from '@playwright/test';
import { games } from '../../src/games';

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/api/v1/auth/config', route => route.fulfill({
    headers: {
      'access-control-allow-origin': new URL(baseURL!).origin,
      'access-control-allow-credentials': 'true',
    },
    json: { provider: 'legacy' },
  }));
});

test('从主站进入游戏厅，按需加载每段实机演示', async ({ page }) => {
  const media: string[] = [];
  page.on('request', req => {
    if (/\/arcade\/.*\.(mp4|html|png)$/.test(req.url())) media.push(req.url());
  });
  await page.goto('/');
  await page.getByRole('link', { name: /进入游戏厅/ }).click();
  await expect(page).toHaveURL('/games');
  await expect(page.getByRole('heading', { name: '游戏厅' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^开始试玩/ })).toHaveCount(games.length);
  expect(media).toEqual([]);
  for (const game of games) {
    const trigger = page.getByRole('button', { name: '观看' + game.title + '实机演示' });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: game.title + '实机演示' });
    const video = dialog.locator('video');
    await expect(video).toHaveAttribute('src', '/arcade/' + game.id + '.mp4');
    await expect.poll(() => video.evaluate(el => el.currentTime)).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('video[src]')).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
  expect(media.every(url => url.endsWith('.mp4'))).toBe(true);
});

test('每个版本都能在站内启动、操作和返回，深链可刷新', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.goto('/games');
  for (const game of games) {
    await page.getByRole('link', { name: '开始试玩' + game.title }).click();
    await expect(page).toHaveURL('/games/' + game.id);
    const frame = page.frameLocator('iframe');
    await expect(frame.locator('canvas')).toBeVisible();
    await expect(frame.locator('#loading')).toBeHidden();
    await expect(page.locator('iframe')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(frame.getByText('已暂停', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(frame.getByText('已暂停', { exact: true })).toBeHidden();
    await page.getByRole('link', { name: '游戏厅' }).click();
    await expect(page).toHaveURL('/games');
  }
  await page.goto('/games/ash-basin');
  await page.reload();
  await expect(page.frameLocator('iframe').locator('#loading')).toBeHidden();
  await page.keyboard.press('f');
  await expect(page.frameLocator('iframe').locator('#seat')).toHaveText('上车');
  await page.goto('/games/unknown');
  await expect(page).toHaveURL('/games');
  expect(errors).toEqual([]);
});

test.describe('触屏访问', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('手机导航、实机演示、触控上下车与横屏摇杆', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '打开导航' }).tap();
    await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '游戏' }).tap();
    await page.getByRole('button', { name: '观看赤沙盆地实机演示' }).tap();
    await page.getByRole('dialog').getByRole('link', { name: '开始试玩赤沙盆地' }).tap();
    const frame = page.frameLocator('iframe');
    await expect(frame.locator('#loading')).toBeHidden();
    await frame.locator('[data-input=f]').tap();
    await expect(frame.locator('#seat')).toHaveText('上车');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(frame.locator('#stick')).toBeInViewport({ ratio: 1 });
    await expect(frame.locator('canvas')).toBeInViewport({ ratio: .99 });
    await expect(frame.locator('[data-input=j]')).toBeInViewport();
  });
});
