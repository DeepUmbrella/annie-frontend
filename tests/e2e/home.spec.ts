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

test('主站展示应用入口，博客保留独立路径', async ({ page }) => {
  await expect(page).toHaveTitle('Linany 零安妮 · 主站');
  await expect(page.getByRole('heading', { name: '欢迎来到零安妮' })).toBeVisible();
  await page.getByRole('link', { name: '探索应用' }).click();
  await expect(page.getByRole('heading', { name: '应用与服务' })).toBeInViewport();
  const apps = page.getByRole('region', { name: '应用与服务' });
  await expect(apps.getByRole('link', { name: /技术专题/ })).toHaveAttribute('href', '/features');
  await expect(apps.getByRole('link', { name: /Annie 对话/ })).toHaveAttribute('href', '/chat');
  await expect(apps.getByRole('link', { name: /开发者文档/ })).toHaveAttribute('href', '/docs');
  await page.getByRole('link', { name: '阅读博客' }).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.getByRole('heading', { name: 'AI 开发笔记' })).toBeVisible();
  await page.getByRole('link', { name: 'Linany 主站' }).click();
  await expect(page.getByRole('heading', { name: '欢迎来到零安妮' })).toBeVisible();
});

test('首页卡片和主导航都进入海克斯麻将大厅', async ({ page }) => {
  const url = 'https://rooms.linany.com/';
  const apps = page.getByRole('region', { name: '应用与服务' });
  const card = apps.getByRole('link', { name: /海克斯麻将/ });
  await expect(card).toContainText('横屏');
  await expect(card).toHaveAttribute('href', url);
  const nav = page.getByRole('navigation', { name: '主导航' });
  await expect(nav.getByRole('link', { name: '海克斯麻将' })).toHaveAttribute('href', url);
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<h1>海克斯麻将</h1>' }));
  await card.click();
  await expect(page).toHaveURL(url);
});

test('窄屏主导航支持键盘关闭和站内跳转', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const menu = page.getByRole('button', { name: '打开导航' });
  await menu.click();
  const nav = page.getByRole('navigation', { name: '主导航' });
  await expect(nav.getByRole('link', { name: '海克斯麻将' })).toHaveAttribute('href', 'https://rooms.linany.com/');
  await expect(nav.getByRole('link', { name: '博客' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await menu.click();
  await nav.getByRole('link', { name: '文档' }).click();
  await expect(nav).toBeHidden();
  await expect(page).toHaveURL(/\/docs$/);
  await expect(page.getByRole('heading', { name: '开发者文档' })).toBeVisible();
});

test('主站保留旧博客账号入口，未登录访问对话可返回原页面', async ({ page }) => {
  await page.getByRole('link', { name: '旧博客账号登录' }).click();
  await expect(page).toHaveURL(/\/login\?legacy=1$/);
  await expect(page.getByRole('heading', { name: '旧账号登录' })).toBeVisible();
  await page.getByRole('link', { name: 'Linany 主站' }).click();
  await page.getByRole('link', { name: /开始对话/ }).click();
  await expect(page.getByRole('link', { name: '前往登录' })).toHaveAttribute('href', '/login?returnTo=%2Fchat');
});
