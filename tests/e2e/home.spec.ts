import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
  const headers = {
    'access-control-allow-origin': new URL(baseURL!).origin,
    'access-control-allow-credentials': 'true',
  };
  await page.route('**/api/v1/auth/config', route => route.fulfill({ headers, json: { provider: 'casdoor' } }));
  await page.route('**/api/v1/auth/me', route => route.fulfill({ headers, status: 401 }));
  await page.route('**/api/v1/blog/posts', route => route.fulfill({ headers, json: [] }));
  await page.goto('/');
});

test('个人博客首页保留开发笔记、Annie 对话和其他栏目', async ({ page }) => {
  await expect(page).toHaveTitle('Linany 零安妮 · 主站');
  await expect(page.getByRole('heading', { name: '零安妮的个人博客' })).toBeVisible();
  await expect(page.getByText(/AI 开发笔记.*Annie 聊天/)).toBeVisible();
  await page.getByRole('link', { name: '更多栏目' }).click();
  await expect(page.getByRole('heading', { name: '博客栏目' })).toBeInViewport();
  const apps = page.getByRole('region', { name: '博客栏目' });
  await expect(apps.getByRole('link', { name: /技术专题/ })).toHaveAttribute('href', '/features');
  await expect(apps.getByRole('link', { name: /Annie 对话/ })).toHaveAttribute('href', '/chat');
  await expect(apps.getByRole('link', { name: /圆桌计分/ })).toHaveAttribute('href', '/score');
  await expect(apps.getByRole('link', { name: /进入游戏厅/ })).toHaveAttribute('href', '/games');
  await expect(apps.getByRole('link', { name: /开发者文档/ })).toHaveAttribute('href', '/docs');
  await page.getByRole('link', { name: '开发笔记' }).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.getByRole('heading', { name: 'AI 开发笔记' })).toBeVisible();
  await page.getByRole('link', { name: 'Linany 主站' }).click();
  await expect(page.getByRole('heading', { name: '零安妮的个人博客' })).toBeVisible();
});

test('首页及站内栏目均不展示麻将入口', async ({ page }) => {
  const gameLinks = page.locator('a[href*="rooms.linany.com"]');
  await expect(page.getByRole('heading', { name: '零安妮的个人博客' })).toBeVisible();
  await expect(gameLinks).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('麻将');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /个人博客/);
  await expect(page.locator('meta[content*="麻将"]')).toHaveCount(0);
  await page.getByRole('link', { name: '开发笔记' }).click();
  const nav = page.getByRole('navigation', { name: '主导航' });
  await expect(page).toHaveURL('/blog');
  await expect(gameLinks).toHaveCount(0);
  for (const [label, path] of [
    ['技术专题', '/features'], ['文档', '/docs'], ['关于', '/contact'], ['Annie 对话', '/chat'],
  ]) {
    await nav.getByRole('link', { name: label }).click();
    await expect(page).toHaveURL(path);
    await expect(nav).not.toContainText('麻将');
    await expect(gameLinks).toHaveCount(0);
  }
  await nav.getByRole('link', { name: '首页' }).click();
  await expect(page).toHaveURL('/');
  await expect(gameLinks).toHaveCount(0);
});

test('窄屏主导航支持键盘关闭和站内跳转', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const menu = page.getByRole('button', { name: '打开导航' });
  await menu.click();
  const nav = page.getByRole('navigation', { name: '主导航' });
  await expect(page.locator('a[href*="rooms.linany.com"]')).toHaveCount(0);
  await expect(nav.getByRole('link', { name: '计分' })).toHaveAttribute('href', '/score');
  await expect(nav.getByRole('link', { name: '博客' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await menu.click();
  await nav.getByRole('link', { name: '文档' }).click();
  await expect(nav).toBeHidden();
  await expect(page).toHaveURL(/\/docs$/);
  await expect(page.getByRole('heading', { name: '开发者文档' })).toBeVisible();
  await menu.click();
  await expect(nav).toBeVisible();
  await expect(nav).not.toContainText('麻将');
  await expect(page.locator('a[href*="rooms.linany.com"]')).toHaveCount(0);
});

test('主站保留旧博客账号入口，未登录访问对话可返回原页面', async ({ page }) => {
  await page.getByRole('link', { name: '旧博客账号登录' }).click();
  await expect(page).toHaveURL(/\/login\?legacy=1$/);
  await expect(page.getByRole('heading', { name: '旧账号登录' })).toBeVisible();
  await page.getByRole('link', { name: 'Linany 主站' }).click();
  await page.getByRole('link', { name: /开始对话/ }).click();
  await expect(page.getByRole('link', { name: '前往登录' })).toHaveAttribute('href', '/login?returnTo=%2Fchat');
});
