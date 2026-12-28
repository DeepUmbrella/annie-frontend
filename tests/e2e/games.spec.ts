import { test, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Game } from '../../src/games';

const origin = process.env.VITE_ARCADE_ORIGIN || 'https://games.linany.com';
const endpoint = origin + '/catalog.json';
const cors = { 'access-control-allow-origin': '*' };
const dist = resolve(process.env.ARCADE_DIST || '../../linany-arcade/dist');
const catalog = resolve(dist, 'catalog.json');

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/api/v1/auth/config', route => route.fulfill({
    headers: { 'access-control-allow-origin': new URL(baseURL!).origin, 'access-control-allow-credentials': 'true' },
    json: { provider: 'legacy' },
  }));
});

function group(id: string) {
  const path = '/games/' + id + '/';
  const demo = { id, title: '试玩 ' + id, description: '简介', entry: path + 'play.html',
    cover: path + 'poster.jpg', video: path + 'trailer.mp4' };
  return { id, title: '游戏 ' + id, demos: [demo], defaultDemo: id };
}

test('只改清单即可新增、排序、切换推荐版本和整组下架', async ({ page }) => {
  const a = group('one');
  const b = group('two');
  const games = [a];
  await page.route(origin + '/games/**', route => route.fulfill({ status: 200, body: '' }));
  await page.route(endpoint, route => route.fulfill({ headers: cors, json: { version: 1, games } }));
  await page.goto('/games');
  await expect(page.locator('.arcade-feature > div > h2')).toHaveText(['试玩 one']);
  await expect(page.locator('.arcade-archive')).toHaveCount(0);
  b.demos.push({ ...b.demos[0], id: 'new', title: '新版', entry: '/games/two/new.html' });
  b.defaultDemo = 'new';
  games.unshift(b);
  await page.reload();
  await expect(page.locator('.arcade-feature > div > h2')).toHaveText(['新版', '试玩 one']);
  await expect(page.locator('.arcade-archive h3')).toHaveText('试玩 two');
  await page.getByRole('link', { name: '开始试玩新版' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', origin + '/games/two/new.html');
  games.splice(0);
  await page.reload();
  await expect(page).toHaveURL('/games');
  await expect(page.getByText('暂时没有上架的游戏。')).toBeVisible();
});

test('无效地址和网络错误不加载游戏，重试可以恢复深链', async ({ page }) => {
  const a = group('one');
  let fail = true;
  await page.route(endpoint, route => fail ? route.fulfill({ status: 503, headers: cors }) :
    route.fulfill({ headers: cors, json: { version: 1, games: [a] } }));
  await page.route(origin + '/games/**', route => route.fulfill({ status: 200, body: '' }));
  await page.goto('/games/one');
  await expect(page.getByRole('alert')).toBeVisible();
  fail = false;
  for (const entry of ['https://example.org/game.html', '/games/one/../private.html']) {
    a.demos[0].entry = entry;
    const received = page.waitForResponse(endpoint);
    await page.getByRole('button', { name: '重新加载' }).click();
    await received;
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.locator('iframe')).toHaveCount(0);
  }
  a.demos[0].entry = '/games/one/play.html';
  await page.getByRole('button', { name: '重新加载' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', origin + '/games/one/play.html');
});

test.describe('独立游戏库实机验收', () => {
  const games: Game[] = existsSync(catalog)
    ? JSON.parse(readFileSync(catalog, 'utf8')).games.flatMap((item: { demos: Game[] }) => item.demos)
    : [];
  test.skip(!games.length, '设置 ARCADE_DIST 指向已生成的游戏库目录');
  test.beforeEach(async ({ page }) => {
    await page.route(origin + '/**', route => {
      const file = resolve(dist, '.' + new URL(route.request().url()).pathname);
      return route.fulfill({ path: file, headers: cors });
    });
  });
  test('从主站进入游戏厅，按需加载每段实机演示', async ({ page }) => {
    const media: string[] = [];
    page.on('request', req => {
      if (req.url().startsWith(origin) && /\.(mp4|html)$/.test(req.url())) media.push(req.url());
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
      await expect(video).toHaveAttribute('src', origin + game.video);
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
    if (!games.some(game => game.id === 'ash-basin')) return;
    await page.goto('/games/ash-basin');
    await page.reload();
    await expect(page.frameLocator('iframe').locator('canvas')).toBeVisible();
    await expect(page.frameLocator('iframe').locator('#loading')).toBeHidden();
    await expect(page.locator('iframe')).toBeFocused();
    await page.keyboard.press('f');
    await expect(page.frameLocator('iframe').locator('#seat')).toHaveText('上车');
    await page.goto('/games/unknown');
    await expect(page).toHaveURL('/games');
    expect(errors).toEqual([]);
  });

  test.describe('触屏访问', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
    test('手机导航、实机演示、触控上下车与横屏摇杆', async ({ page }) => {
      test.skip(!games.some(game => game.id === 'ash-basin'));
      await page.goto('/');
      await page.getByRole('button', { name: '打开导航' }).tap();
      await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '游戏' }).tap();
      await page.getByRole('button', { name: '观看赤沙盆地实机演示' }).tap();
      await page.getByRole('dialog').getByRole('link', { name: '开始试玩赤沙盆地' }).tap();
      const frame = page.frameLocator('iframe');
      await expect(frame.locator('canvas')).toBeVisible();
      await expect(frame.locator('#loading')).toBeHidden();
      await frame.locator('[data-input=f]').tap();
      await expect(frame.locator('#seat')).toHaveText('上车');
      await page.setViewportSize({ width: 844, height: 390 });
      await expect(frame.locator('#stick')).toBeInViewport({ ratio: 1 });
      await expect(frame.locator('canvas')).toBeInViewport({ ratio: .99 });
      await expect(frame.locator('[data-input=j]')).toBeInViewport();
    });
  });
});
